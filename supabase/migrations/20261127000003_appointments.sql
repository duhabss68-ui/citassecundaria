-- =====================================================================
-- Severo Conecta · 0003 · Citas, historial, acuerdos y motor de reservas
-- =====================================================================

create table public.appointments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references public.schools(id) on delete cascade,
  cycle_id         uuid not null references public.school_cycles(id) on delete restrict,
  folio            text not null unique,
  teacher_id       uuid not null references public.teachers(id) on delete restrict,
  guardian_id      uuid not null references public.profiles(id) on delete restrict,
  student_id       uuid not null references public.students(id) on delete restrict,
  group_id         uuid references public.groups(id) on delete set null,   -- foto del grupo al agendar
  starts_at        timestamptz not null,
  ends_at          timestamptz not null,
  status           public.appointment_status not null default 'pending',
  awaiting_role    public.app_role,               -- quién debe responder (null = nadie)
  initiated_by     public.app_role not null,
  reason_category  public.reason_category not null,
  reason_text      text check (char_length(reason_text) <= 500),
  location         text not null,
  last_message     text check (char_length(last_message) <= 500),
  cancel_reason    text check (char_length(cancel_reason) <= 300),
  reminder_sent_at timestamptz,
  attendance_marked_at timestamptz,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '60 minutes'),
  -- Garantía física contra dobles reservaciones (incluso con solicitudes
  -- simultáneas): un docente no puede tener dos citas activas empalmadas.
  constraint appointments_teacher_no_overlap exclude using gist (
    teacher_id with =, tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed', 'rescheduled')),
  -- Una familia tampoco puede estar en dos reuniones a la vez.
  constraint appointments_guardian_no_overlap exclude using gist (
    guardian_id with =, tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed', 'rescheduled'))
);
create index appointments_teacher_time on public.appointments (teacher_id, starts_at);
create index appointments_guardian_time on public.appointments (guardian_id, starts_at desc);
create index appointments_student on public.appointments (student_id);
create index appointments_school_time on public.appointments (school_id, starts_at);
create trigger appointments_touch before update on public.appointments
  for each row execute function app.touch_updated_at();

create table public.appointment_events (
  id              bigint generated always as identity primary key,
  appointment_id  uuid not null references public.appointments(id) on delete cascade,
  actor_id        uuid references public.profiles(id) on delete set null,
  actor_role      public.app_role,
  action          text not null,
  from_status     public.appointment_status,
  to_status       public.appointment_status,
  from_starts_at  timestamptz,
  to_starts_at    timestamptz,
  note            text,
  created_at      timestamptz not null default now()
);
create index appointment_events_appt on public.appointment_events (appointment_id, created_at);

-- Acuerdos, compromisos y observaciones privadas del docente
create table public.appointment_notes (
  id                   uuid primary key default gen_random_uuid(),
  appointment_id       uuid not null references public.appointments(id) on delete cascade,
  author_id            uuid not null references public.profiles(id) on delete cascade,
  kind                 public.note_kind not null,
  body                 text not null check (char_length(body) between 2 and 2000),
  shared_with_guardian boolean not null default false,
  due_on               date,
  completed_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- Las observaciones privadas jamás se comparten.
  check (not (kind = 'private' and shared_with_guardian)),
  check (due_on is null or kind = 'commitment')
);
create index appointment_notes_appt on public.appointment_notes (appointment_id);
create trigger appointment_notes_touch before update on public.appointment_notes
  for each row execute function app.touch_updated_at();

-- =====================================================================
-- Utilidades de fecha en español (independiente del locale del servidor)
-- =====================================================================
create or replace function app.school_tz(p_school uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select timezone from public.schools where id = p_school), 'America/Mexico_City')
$$;

create or replace function app.fmt_datetime(p_ts timestamptz, p_tz text) returns text
language sql immutable as $$
  select (array['lunes','martes','miércoles','jueves','viernes','sábado','domingo'])
           [extract(isodow from (p_ts at time zone p_tz))::int]
      || ' ' || extract(day from (p_ts at time zone p_tz))::int
      || ' de ' || (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto',
                          'septiembre','octubre','noviembre','diciembre'])
           [extract(month from (p_ts at time zone p_tz))::int]
      || ' a las ' || to_char(p_ts at time zone p_tz, 'HH24:MI') || ' h'
$$;

create or replace function app.teacher_display_name(p_teacher uuid) returns text
language sql stable security definer set search_path = '' as $$
  select t.title || ' ' || p.full_name
  from public.teachers t join public.profiles p on p.id = t.id
  where t.id = p_teacher
$$;

-- =====================================================================
-- Motor de disponibilidad
-- =====================================================================

-- ¿El calendario escolar bloquea este intervalo?
create or replace function app.calendar_blocks(p_school uuid, p_starts timestamptz, p_ends timestamptz)
returns boolean language sql stable security definer set search_path = '' as $$
  with tz as (select app.school_tz(p_school) as name),
  local as (
    select (p_starts at time zone tz.name) as ls, (p_ends at time zone tz.name) as le from tz
  )
  select exists (
    select 1
    from public.school_calendar_events e, local
    where e.school_id = p_school
      and e.blocks_appointments
      and local.ls::date between e.starts_on and e.ends_on
      and (
        e.starts_at is null
        or app.day_range(e.starts_at, e.ends_at) && app.day_range(local.ls::time, local.le::time)
      )
  )
$$;

-- Devuelve el motivo por el que un intervalo NO es reservable para el
-- docente, o NULL si está libre. Es la única fuente de verdad: la usan
-- tanto el listado de espacios como la reservación y la reprogramación.
create or replace function app.slot_conflict(
  p_teacher uuid,
  p_starts timestamptz,
  p_ends timestamptz,
  p_exclude_appointment uuid default null
) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_school   uuid;
  v_tz       text;
  v_ls       timestamp;
  v_le       timestamp;
  v_cycle    public.school_cycles;
begin
  select t.school_id into v_school
  from public.teachers t join public.profiles p on p.id = t.id
  where t.id = p_teacher and p.status = 'active';
  if v_school is null then return 'teacher_inactive'; end if;

  v_tz := app.school_tz(v_school);
  v_ls := p_starts at time zone v_tz;
  v_le := p_ends at time zone v_tz;

  if v_ls::date <> v_le::date then return 'spans_days'; end if;

  select * into v_cycle from public.school_cycles
  where school_id = v_school and is_current;
  if v_cycle.id is null or v_ls::date not between v_cycle.starts_on and v_cycle.ends_on then
    return 'outside_cycle';
  end if;

  -- Jornada laboral
  if not exists (
    select 1 from public.teacher_workdays w
    where w.teacher_id = p_teacher and w.cycle_id = v_cycle.id
      and w.weekday = extract(isodow from v_ls)
      and w.starts_at <= v_ls::time and w.ends_at >= v_le::time
  ) then
    return 'outside_workday';
  end if;

  -- Clases y horas administrativas
  if exists (
    select 1 from public.teacher_schedule_blocks b
    where b.teacher_id = p_teacher and b.cycle_id = v_cycle.id
      and b.weekday = extract(isodow from v_ls)
      and app.day_range(b.starts_at, b.ends_at) && app.day_range(v_ls::time, v_le::time)
  ) then
    return 'class_time';
  end if;

  -- Calendario escolar
  if app.calendar_blocks(v_school, p_starts, p_ends) then
    return 'school_closed';
  end if;

  -- Bloqueos del docente
  if exists (
    select 1 from public.teacher_blackouts x
    where x.teacher_id = p_teacher
      and tstzrange(x.starts_at, x.ends_at) && tstzrange(p_starts, p_ends)
  ) then
    return 'blocked';
  end if;

  -- Citas activas
  if exists (
    select 1 from public.appointments a
    where a.teacher_id = p_teacher
      and a.status in ('pending', 'confirmed', 'rescheduled')
      and a.id is distinct from p_exclude_appointment
      and tstzrange(a.starts_at, a.ends_at) && tstzrange(p_starts, p_ends)
  ) then
    return 'taken';
  end if;

  return null;
end $$;

-- Genera los espacios reservables dentro de los horarios de atención
-- autorizados, aplicando todas las restricciones y la política escolar.
create or replace function app.compute_slots(
  p_teacher uuid,
  p_from date,
  p_to date,
  p_exclude_appointment uuid default null
) returns table (starts_at timestamptz, ends_at timestamptz, location text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_teacher  public.teachers;
  v_policy   public.school_policies;
  v_tz       text;
  v_cycle    uuid;
  v_min      timestamptz;
  v_max      timestamptz;
  v_step     interval;
begin
  select * into v_teacher from public.teachers where id = p_teacher;
  if v_teacher.id is null then return; end if;
  select * into v_policy from public.school_policies where school_id = v_teacher.school_id;
  v_tz    := app.school_tz(v_teacher.school_id);
  v_cycle := app.current_cycle_id(v_teacher.school_id);
  v_step  := make_interval(mins => v_teacher.slot_minutes);
  v_min   := now() + make_interval(hours => coalesce(v_policy.min_notice_hours, 12));
  v_max   := now() + make_interval(days => coalesce(v_policy.max_advance_days, 30));

  if p_to < p_from or p_to - p_from > 62 then
    raise exception 'Rango de fechas inválido.' using errcode = 'P0001', hint = 'invalid_range';
  end if;

  return query
  with days as (
    select d::date as day
    from generate_series(p_from, p_to, interval '1 day') d
  ),
  candidates as (
    select
      ((dy.day + oh.starts_at) + s.n * v_step) at time zone v_tz       as s_at,
      ((dy.day + oh.starts_at) + (s.n + 1) * v_step) at time zone v_tz as e_at,
      coalesce(oh.location, v_teacher.default_location, v_policy.default_location) as loc
    from days dy
    join public.office_hours oh
      on oh.teacher_id = p_teacher and oh.cycle_id = v_cycle and oh.is_active
     and oh.weekday = extract(isodow from dy.day)
    cross join lateral generate_series(
      0,
      floor(extract(epoch from (oh.ends_at - oh.starts_at)) / extract(epoch from v_step))::int - 1
    ) as s(n)
  )
  select c.s_at, c.e_at, c.loc
  from candidates c
  where c.s_at >= v_min
    and c.s_at <= v_max
    and app.slot_conflict(p_teacher, c.s_at, c.e_at, p_exclude_appointment) is null
  order by c.s_at;
end $$;

create or replace function app.new_folio() returns text
language plpgsql volatile set search_path = '' as $$
declare v text;
begin
  loop
    v := 'SC-' || to_char(now(), 'YY') || '-' || app.random_code(6);
    exit when not exists (select 1 from public.appointments where folio = v);
  end loop;
  return v;
end $$;

create or replace function app.conflict_message(p_code text) returns text
language sql immutable as $$
  select case p_code
    when 'taken'           then 'Ese horario acaba de ser reservado por otra familia. Elige otro, por favor.'
    when 'class_time'      then 'El horario coincide con una clase u hora administrativa del docente.'
    when 'outside_workday' then 'El horario está fuera de la jornada laboral del docente.'
    when 'school_closed'   then 'Ese día no hay atención por calendario escolar (festivo, suspensión o actividad).'
    when 'blocked'         then 'El docente bloqueó ese horario.'
    when 'outside_cycle'   then 'La fecha está fuera del ciclo escolar vigente.'
    when 'teacher_inactive'then 'El docente no está disponible actualmente.'
    when 'spans_days'      then 'La cita debe iniciar y terminar el mismo día.'
    when 'not_offered'     then 'Ese horario ya no está disponible. Actualiza la lista y elige otro.'
    else 'El horario no está disponible.'
  end
$$;

create or replace function app.raise_conflict(p_code text) returns void
language plpgsql as $$
begin
  raise exception '%', app.conflict_message(p_code) using errcode = 'P0001', hint = p_code;
end $$;

create or replace function app.lock_teacher(p_teacher uuid) returns void
language sql volatile as $$
  select pg_advisory_xact_lock(hashtextextended(p_teacher::text, 7))
$$;

-- =====================================================================
-- RPC públicas (llamadas desde la aplicación con la sesión del usuario)
-- =====================================================================

-- Espacios disponibles: sólo horarios de atención autorizados. Nunca
-- expone el horario laboral completo ni las citas de otras familias.
create or replace function public.get_available_slots(
  p_teacher uuid,
  p_student uuid,
  p_from date,
  p_to date,
  p_exclude_appointment uuid default null
) returns table (starts_at timestamptz, ends_at timestamptz, location text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (
    (app.is_guardian_of(p_student) and app.teacher_teaches(p_teacher, p_student))
    or (app.is_teacher() and auth.uid() = p_teacher)
    or (app.is_admin() and app.school_id() = (select school_id from public.teachers where id = p_teacher))
  ) then
    raise exception 'No tienes permiso para consultar esta agenda.' using errcode = '42501';
  end if;

  if p_exclude_appointment is not null and not exists (
    select 1 from public.appointments a
    where a.id = p_exclude_appointment and (a.guardian_id = auth.uid() or a.teacher_id = auth.uid())
  ) then
    p_exclude_appointment := null;
  end if;

  if not exists (select 1 from public.teachers where id = p_teacher and accepts_requests)
     and not (auth.uid() = p_teacher) then
    return;
  end if;

  return query select * from app.compute_slots(p_teacher, p_from, p_to, p_exclude_appointment);
end $$;

-- Solicitud de cita por parte de la familia
create or replace function public.request_appointment(
  p_student uuid,
  p_teacher uuid,
  p_starts_at timestamptz,
  p_reason_category public.reason_category,
  p_reason_text text default null
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me       public.profiles := app.current_profile();
  v_teacher  public.teachers;
  v_policy   public.school_policies;
  v_slot     record;
  v_appt     public.appointments;
  v_group    uuid;
  v_count    int;
begin
  if v_me.id is null or v_me.role <> 'guardian' or v_me.status <> 'active' then
    raise exception 'Tu cuenta aún no está verificada por la escuela.' using errcode = '42501', hint = 'account_not_active';
  end if;
  if not app.is_guardian_of(p_student) then
    raise exception 'No tienes un vínculo aprobado con este estudiante.' using errcode = '42501', hint = 'not_linked';
  end if;
  if not app.teacher_teaches(p_teacher, p_student) then
    raise exception 'El docente no atiende al estudiante en el ciclo vigente.' using errcode = '42501', hint = 'not_teacher_of_student';
  end if;

  select * into v_teacher from public.teachers where id = p_teacher;
  if not v_teacher.accepts_requests then
    raise exception 'El docente no está recibiendo solicitudes por el momento.' using errcode = 'P0001', hint = 'not_accepting';
  end if;
  select * into v_policy from public.school_policies where school_id = v_teacher.school_id;

  if p_reason_text is not null and char_length(trim(p_reason_text)) > 500 then
    raise exception 'El motivo no puede exceder 500 caracteres.' using errcode = 'P0001', hint = 'reason_too_long';
  end if;

  -- Protección contra solicitudes abusivas
  select count(*) into v_count from public.appointments
  where guardian_id = v_me.id and status = 'pending' and starts_at > now();
  if v_count >= v_policy.max_pending_per_guardian then
    raise exception 'Tienes % solicitudes pendientes. Espera la respuesta de los docentes antes de solicitar otra.', v_count
      using errcode = 'P0001', hint = 'too_many_pending';
  end if;

  select count(*) into v_count from public.appointments
  where guardian_id = v_me.id and created_at > now() - interval '24 hours' and initiated_by = 'guardian';
  if v_count >= v_policy.max_requests_per_day then
    raise exception 'Alcanzaste el límite de solicitudes por día. Intenta mañana.' using errcode = 'P0001', hint = 'daily_limit';
  end if;

  if exists (
    select 1 from public.appointments
    where guardian_id = v_me.id and teacher_id = p_teacher and student_id = p_student
      and status in ('pending', 'confirmed', 'rescheduled') and starts_at > now()
  ) then
    raise exception 'Ya tienes una cita activa con este docente para este estudiante.' using errcode = 'P0001', hint = 'duplicate_active';
  end if;

  -- Serializa las reservaciones del docente y valida contra el motor
  perform app.lock_teacher(p_teacher);

  select s.* into v_slot
  from app.compute_slots(p_teacher, (p_starts_at at time zone app.school_tz(v_teacher.school_id))::date,
                                    (p_starts_at at time zone app.school_tz(v_teacher.school_id))::date) s
  where s.starts_at = p_starts_at;

  if v_slot.starts_at is null then
    perform app.raise_conflict(coalesce(
      app.slot_conflict(p_teacher, p_starts_at, p_starts_at + make_interval(mins => v_teacher.slot_minutes)),
      'not_offered'));
  end if;

  select se.group_id into v_group
  from public.student_enrollments se
  where se.student_id = p_student and se.cycle_id = app.current_cycle_id(v_teacher.school_id);

  begin
    insert into public.appointments (
      school_id, cycle_id, folio, teacher_id, guardian_id, student_id, group_id,
      starts_at, ends_at, status, awaiting_role, initiated_by,
      reason_category, reason_text, location, created_by
    ) values (
      v_teacher.school_id, app.current_cycle_id(v_teacher.school_id), app.new_folio(),
      p_teacher, v_me.id, p_student, v_group,
      v_slot.starts_at, v_slot.ends_at, 'pending', 'teacher', 'guardian',
      p_reason_category, nullif(trim(p_reason_text), ''), v_slot.location, v_me.id
    ) returning * into v_appt;
  exception when exclusion_violation then
    perform app.raise_conflict('taken');
  end;

  return v_appt;
end $$;

-- El docente invita directamente a una familia
create or replace function public.invite_guardian(
  p_student uuid,
  p_guardian uuid,
  p_starts_at timestamptz,
  p_reason_category public.reason_category,
  p_message text default null,
  p_location text default null
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_teacher public.teachers;
  v_policy  public.school_policies;
  v_conf    text;
  v_appt    public.appointments;
  v_ends    timestamptz;
begin
  if not app.is_teacher() then
    raise exception 'Sólo los docentes pueden enviar invitaciones.' using errcode = '42501';
  end if;
  select * into v_teacher from public.teachers where id = auth.uid();
  select * into v_policy from public.school_policies where school_id = v_teacher.school_id;

  if not app.teacher_teaches(v_teacher.id, p_student) then
    raise exception 'No atiendes a este estudiante en el ciclo vigente.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.guardian_students gs join public.profiles p on p.id = gs.guardian_id
    where gs.student_id = p_student and gs.guardian_id = p_guardian
      and gs.status = 'approved' and p.status = 'active'
  ) then
    raise exception 'La persona seleccionada no es un tutor verificado del estudiante.' using errcode = 'P0001', hint = 'not_linked';
  end if;
  if p_starts_at < now() + interval '1 hour' then
    raise exception 'La invitación debe programarse con al menos una hora de anticipación.' using errcode = 'P0001', hint = 'too_soon';
  end if;
  if extract(epoch from p_starts_at)::bigint % 300 <> 0 then
    raise exception 'La hora debe ser múltiplo de 5 minutos.' using errcode = 'P0001', hint = 'bad_alignment';
  end if;

  v_ends := p_starts_at + make_interval(mins => v_teacher.slot_minutes);
  perform app.lock_teacher(v_teacher.id);
  v_conf := app.slot_conflict(v_teacher.id, p_starts_at, v_ends);
  if v_conf is not null then perform app.raise_conflict(v_conf); end if;

  begin
    insert into public.appointments (
      school_id, cycle_id, folio, teacher_id, guardian_id, student_id, group_id,
      starts_at, ends_at, status, awaiting_role, initiated_by,
      reason_category, reason_text, location, last_message, created_by
    ) values (
      v_teacher.school_id, app.current_cycle_id(v_teacher.school_id), app.new_folio(),
      v_teacher.id, p_guardian, p_student,
      (select group_id from public.student_enrollments
        where student_id = p_student and cycle_id = app.current_cycle_id(v_teacher.school_id)),
      p_starts_at, v_ends, 'pending', 'guardian', 'teacher',
      p_reason_category, nullif(trim(p_message), ''),
      coalesce(nullif(trim(p_location), ''), v_teacher.default_location, v_policy.default_location),
      nullif(trim(p_message), ''), v_teacher.id
    ) returning * into v_appt;
  exception when exclusion_violation then
    raise exception 'El docente o la familia ya tienen una cita en ese horario.' using errcode = 'P0001', hint = 'taken';
  end;
  return v_appt;
end $$;

-- Responder (aceptar / declinar) cuando a mi rol le corresponde
create or replace function public.respond_appointment(
  p_appointment uuid,
  p_accept boolean,
  p_message text default null
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me   public.profiles := app.current_profile();
  v_appt public.appointments;
begin
  select * into v_appt from public.appointments where id = p_appointment for update;
  if v_appt.id is null
     or not (v_appt.teacher_id = v_me.id or v_appt.guardian_id = v_me.id)
     or v_me.status <> 'active' then
    raise exception 'Cita no encontrada.' using errcode = '42501';
  end if;
  if v_appt.awaiting_role is distinct from v_me.role then
    raise exception 'Esta cita no está esperando tu respuesta.' using errcode = 'P0001', hint = 'not_awaiting';
  end if;
  if v_appt.starts_at <= now() then
    raise exception 'La cita ya pasó; no es posible responderla.' using errcode = 'P0001', hint = 'past';
  end if;

  perform set_config('app.event_note', coalesce(p_message, ''), true);

  if p_accept then
    update public.appointments
       set status = 'confirmed', awaiting_role = null, last_message = nullif(trim(p_message), '')
     where id = p_appointment returning * into v_appt;
  elsif v_me.role = 'teacher' then
    if coalesce(trim(p_message), '') = '' then
      raise exception 'Indica a la familia el motivo del rechazo.' using errcode = 'P0001', hint = 'message_required';
    end if;
    update public.appointments
       set status = 'rejected', awaiting_role = null, last_message = trim(p_message)
     where id = p_appointment returning * into v_appt;
  else
    update public.appointments
       set status = 'cancelled', awaiting_role = null, cancel_reason = nullif(trim(p_message), '')
     where id = p_appointment returning * into v_appt;
  end if;
  return v_appt;
end $$;

-- Reprogramar: la familia elige otro espacio autorizado; el docente puede
-- proponer cualquier hora libre dentro de su jornada.
create or replace function public.reschedule_appointment(
  p_appointment uuid,
  p_new_starts_at timestamptz,
  p_message text default null
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me      public.profiles := app.current_profile();
  v_appt    public.appointments;
  v_teacher public.teachers;
  v_slot    record;
  v_conf    text;
  v_ends    timestamptz;
  v_tz      text;
  v_loc     text;
begin
  select * into v_appt from public.appointments where id = p_appointment for update;
  if v_appt.id is null
     or not (v_appt.teacher_id = v_me.id or v_appt.guardian_id = v_me.id)
     or v_me.status <> 'active' then
    raise exception 'Cita no encontrada.' using errcode = '42501';
  end if;
  if v_appt.status not in ('pending', 'confirmed', 'rescheduled') then
    raise exception 'Sólo se pueden reprogramar citas activas.' using errcode = 'P0001', hint = 'not_active';
  end if;
  if v_appt.starts_at <= now() then
    raise exception 'La cita ya pasó.' using errcode = 'P0001', hint = 'past';
  end if;
  if p_new_starts_at = v_appt.starts_at then
    raise exception 'Elige un horario diferente al actual.' using errcode = 'P0001', hint = 'same_time';
  end if;

  select * into v_teacher from public.teachers where id = v_appt.teacher_id;
  v_tz := app.school_tz(v_teacher.school_id);
  perform app.lock_teacher(v_teacher.id);

  if v_me.role = 'guardian' then
    select s.* into v_slot
    from app.compute_slots(v_teacher.id, (p_new_starts_at at time zone v_tz)::date,
                           (p_new_starts_at at time zone v_tz)::date, v_appt.id) s
    where s.starts_at = p_new_starts_at;
    if v_slot.starts_at is null then
      perform app.raise_conflict(coalesce(
        app.slot_conflict(v_teacher.id, p_new_starts_at,
                          p_new_starts_at + make_interval(mins => v_teacher.slot_minutes), v_appt.id),
        'not_offered'));
    end if;
    v_ends := v_slot.ends_at;
    v_loc  := v_slot.location;
  else
    if p_new_starts_at < now() + interval '1 hour' then
      raise exception 'Programa la nueva fecha con al menos una hora de anticipación.' using errcode = 'P0001', hint = 'too_soon';
    end if;
    if extract(epoch from p_new_starts_at)::bigint % 300 <> 0 then
      raise exception 'La hora debe ser múltiplo de 5 minutos.' using errcode = 'P0001', hint = 'bad_alignment';
    end if;
    v_ends := p_new_starts_at + (v_appt.ends_at - v_appt.starts_at);
    v_conf := app.slot_conflict(v_teacher.id, p_new_starts_at, v_ends, v_appt.id);
    if v_conf is not null then perform app.raise_conflict(v_conf); end if;
  end if;

  perform set_config('app.event_note', coalesce(p_message, ''), true);
  begin
    update public.appointments
       set starts_at = p_new_starts_at,
           ends_at = v_ends,
           location = coalesce(v_loc, location),
           status = 'rescheduled',
           awaiting_role = case when v_me.role = 'teacher' then 'guardian'::public.app_role
                                else 'teacher'::public.app_role end,
           last_message = nullif(trim(p_message), ''),
           reminder_sent_at = null
     where id = p_appointment returning * into v_appt;
  exception when exclusion_violation then
    perform app.raise_conflict('taken');
  end;
  return v_appt;
end $$;

create or replace function public.cancel_appointment(
  p_appointment uuid,
  p_reason text default null
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me   public.profiles := app.current_profile();
  v_appt public.appointments;
begin
  select * into v_appt from public.appointments where id = p_appointment for update;
  if v_appt.id is null
     or not (v_appt.teacher_id = v_me.id or v_appt.guardian_id = v_me.id
             or (app.is_admin() and v_appt.school_id = v_me.school_id)) then
    raise exception 'Cita no encontrada.' using errcode = '42501';
  end if;
  if v_appt.status not in ('pending', 'confirmed', 'rescheduled') then
    raise exception 'La cita ya no está activa.' using errcode = 'P0001', hint = 'not_active';
  end if;
  if v_appt.starts_at <= now() then
    raise exception 'La cita ya inició o pasó; regístrala como atendida o como inasistencia.' using errcode = 'P0001', hint = 'past';
  end if;
  if v_me.role <> 'guardian' and coalesce(trim(p_reason), '') = '' then
    raise exception 'Indica el motivo de la cancelación.' using errcode = 'P0001', hint = 'message_required';
  end if;

  perform set_config('app.event_note', coalesce(p_reason, ''), true);
  update public.appointments
     set status = 'cancelled', awaiting_role = null, cancel_reason = nullif(trim(p_reason), '')
   where id = p_appointment returning * into v_appt;
  return v_appt;
end $$;

-- Registro de asistencia (sólo el docente, una vez iniciada la cita)
create or replace function public.mark_attendance(
  p_appointment uuid,
  p_attended boolean
) returns public.appointments
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_appt public.appointments;
begin
  select * into v_appt from public.appointments where id = p_appointment for update;
  if v_appt.id is null or v_appt.teacher_id <> auth.uid() or not app.is_teacher() then
    raise exception 'Cita no encontrada.' using errcode = '42501';
  end if;
  if v_appt.starts_at > now() + interval '10 minutes' then
    raise exception 'La asistencia se registra al momento de la reunión.' using errcode = 'P0001', hint = 'too_early';
  end if;
  if v_appt.status not in ('confirmed', 'rescheduled', 'attended', 'no_show', 'pending') then
    raise exception 'La cita fue cancelada o rechazada.' using errcode = 'P0001', hint = 'not_active';
  end if;
  if v_appt.attendance_marked_at is not null and v_appt.attendance_marked_at < now() - interval '7 days' then
    raise exception 'La asistencia ya no puede modificarse.' using errcode = 'P0001', hint = 'locked';
  end if;

  update public.appointments
     set status = case when p_attended then 'attended'::public.appointment_status
                       else 'no_show'::public.appointment_status end,
         awaiting_role = null,
         attendance_marked_at = now()
   where id = p_appointment returning * into v_appt;
  return v_appt;
end $$;

-- =====================================================================
-- Historial automático de cambios
-- =====================================================================
create or replace function app.log_appointment_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_action text;
  v_note   text := nullif(current_setting('app.event_note', true), '');
begin
  if tg_op = 'INSERT' then
    v_action := case when new.initiated_by = 'teacher' then 'invited' else 'requested' end;
    insert into public.appointment_events (appointment_id, actor_id, actor_role, action, to_status, to_starts_at, note)
    values (new.id, auth.uid(), app.role(), v_action, new.status, new.starts_at,
            coalesce(new.reason_text, v_note));
    return new;
  end if;

  if new.status is distinct from old.status or new.starts_at is distinct from old.starts_at then
    v_action := case
      when new.starts_at is distinct from old.starts_at then 'rescheduled'
      when new.status = 'confirmed' then 'confirmed'
      when new.status = 'rejected'  then 'rejected'
      when new.status = 'cancelled' then 'cancelled'
      when new.status = 'attended'  then 'attended'
      when new.status = 'no_show'   then 'no_show'
      else 'updated' end;
    insert into public.appointment_events
      (appointment_id, actor_id, actor_role, action, from_status, to_status, from_starts_at, to_starts_at, note)
    values (new.id, auth.uid(), app.role(), v_action, old.status, new.status,
            old.starts_at, new.starts_at, v_note);
  end if;
  return new;
end $$;

create trigger appointments_log
  after insert or update on public.appointments
  for each row execute function app.log_appointment_event();
