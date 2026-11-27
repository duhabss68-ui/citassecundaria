-- =====================================================================
-- Severo Conecta · 0004 · Notificaciones, avisos, auditoría, cuentas,
-- vinculación de estudiantes, estadísticas y tareas programadas.
-- =====================================================================

create type public.notification_kind as enum (
  'appointment_requested', 'appointment_invited', 'appointment_confirmed',
  'appointment_rejected', 'appointment_cancelled', 'appointment_rescheduled',
  'appointment_reminder', 'appointment_attendance', 'announcement',
  'account_status', 'link_status'
);
create type public.delivery_channel as enum ('email', 'whatsapp');
create type public.delivery_status as enum ('queued', 'sending', 'sent', 'failed', 'skipped');

-- Centro de notificaciones internas
create table public.notifications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  kind           public.notification_kind not null,
  title          text not null,
  body           text not null,
  link           text,
  appointment_id uuid references public.appointments(id) on delete cascade,
  read_at        timestamptz,
  created_at     timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);
create index notifications_unread on public.notifications (user_id) where read_at is null;

-- Bandeja de salida por canal (correo hoy; WhatsApp listo para integrarse)
create table public.notification_deliveries (
  id              uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications(id) on delete cascade,
  channel         public.delivery_channel not null,
  recipient       text not null,
  status          public.delivery_status not null default 'queued',
  attempts        int not null default 0,
  last_error      text,
  provider_id     text,
  next_attempt_at timestamptz not null default now(),
  sent_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index deliveries_queue on public.notification_deliveries (next_attempt_at)
  where status in ('queued', 'failed');

create or replace function app.notify(
  p_user uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_link text default null,
  p_appointment uuid default null
) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id   uuid;
  v_pref public.profile_private;
begin
  insert into public.notifications (user_id, kind, title, body, link, appointment_id)
  values (p_user, p_kind, p_title, p_body, p_link, p_appointment)
  returning id into v_id;

  select * into v_pref from public.profile_private where id = p_user;
  if v_pref.id is not null and v_pref.notify_email and v_pref.email is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient)
    values (v_id, 'email', v_pref.email);
  end if;
  if v_pref.id is not null and v_pref.notify_whatsapp and v_pref.phone is not null then
    insert into public.notification_deliveries (notification_id, channel, recipient)
    values (v_id, 'whatsapp', v_pref.phone);
  end if;
  return v_id;
end $$;

-- Notificaciones derivadas de los cambios en las citas
create or replace function app.notify_appointment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_tz       text := app.school_tz(new.school_id);
  v_when     text := app.fmt_datetime(new.starts_at, v_tz);
  v_teacher  text := app.teacher_display_name(new.teacher_id);
  v_guardian text := (select full_name from public.profiles where id = new.guardian_id);
  v_student  text := (select full_name from public.students where id = new.student_id);
  v_actor    uuid := auth.uid();
  v_tlink    text := '/docente/citas/' || new.id;
  v_glink    text := '/familia/citas/' || new.id;
begin
  if tg_op = 'INSERT' then
    if new.initiated_by = 'guardian' then
      perform app.notify(new.teacher_id, 'appointment_requested', 'Nueva solicitud de cita',
        v_guardian || ' solicita reunirse el ' || v_when || ' (estudiante: ' || v_student || ').',
        v_tlink, new.id);
    else
      perform app.notify(new.guardian_id, 'appointment_invited', 'Invitación a reunión',
        v_teacher || ' te invita a una reunión el ' || v_when || ' sobre ' || v_student || '. Confirma tu asistencia.',
        v_glink, new.id);
    end if;
    return new;
  end if;

  if new.starts_at is distinct from old.starts_at then
    if v_actor = new.teacher_id then
      perform app.notify(new.guardian_id, 'appointment_rescheduled', 'Tu cita cambió de horario',
        v_teacher || ' propone reunirse el ' || v_when || '. Confirma si puedes asistir.', v_glink, new.id);
    else
      perform app.notify(new.teacher_id, 'appointment_rescheduled', 'Solicitud de reprogramación',
        v_guardian || ' solicita cambiar la reunión al ' || v_when || '.', v_tlink, new.id);
    end if;
  elsif new.status is distinct from old.status then
    case new.status
      when 'confirmed' then
        if v_actor = new.teacher_id then
          perform app.notify(new.guardian_id, 'appointment_confirmed', 'Cita confirmada',
            v_teacher || ' confirmó la reunión del ' || v_when || ' en ' || new.location || '.', v_glink, new.id);
        else
          perform app.notify(new.teacher_id, 'appointment_confirmed', 'La familia confirmó',
            v_guardian || ' confirmó su asistencia el ' || v_when || '.', v_tlink, new.id);
        end if;
      when 'rejected' then
        perform app.notify(new.guardian_id, 'appointment_rejected', 'Solicitud no aceptada',
          v_teacher || ' no pudo aceptar la cita del ' || v_when || '. Motivo: ' || coalesce(new.last_message, 'sin especificar') || '.',
          v_glink, new.id);
      when 'cancelled' then
        if v_actor = new.guardian_id then
          perform app.notify(new.teacher_id, 'appointment_cancelled', 'Cita cancelada por la familia',
            v_guardian || ' canceló la reunión del ' || v_when || '.', v_tlink, new.id);
        else
          perform app.notify(new.guardian_id, 'appointment_cancelled', 'Cita cancelada',
            'La reunión del ' || v_when || ' con ' || v_teacher || ' fue cancelada. Motivo: '
            || coalesce(new.cancel_reason, 'sin especificar') || '.', v_glink, new.id);
          if v_actor is distinct from new.teacher_id then
            perform app.notify(new.teacher_id, 'appointment_cancelled', 'Cita cancelada por la dirección',
              'La reunión del ' || v_when || ' fue cancelada por la dirección.', v_tlink, new.id);
          end if;
        end if;
      else null;
    end case;
  end if;
  return new;
end $$;

create trigger appointments_notify
  after insert or update on public.appointments
  for each row execute function app.notify_appointment_change();

-- Difusión en tiempo real: avisa a quien esté viendo la agenda de un
-- docente que su disponibilidad cambió (sin exponer datos de la cita).
create or replace function app.broadcast_availability()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_teacher uuid := coalesce(new.teacher_id, old.teacher_id);
begin
  begin
    perform realtime.send(
      jsonb_build_object('teacher_id', v_teacher, 'at', now()),
      'availability_changed',
      'availability:' || v_teacher::text,
      false
    );
  exception when others then
    null; -- Realtime no disponible (p. ej. entorno local de pruebas)
  end;
  return null;
end $$;

create trigger appointments_broadcast
  after insert or update of status, starts_at, ends_at or delete on public.appointments
  for each row execute function app.broadcast_availability();
create trigger office_hours_broadcast
  after insert or update or delete on public.office_hours
  for each row execute function app.broadcast_availability();
create trigger blackouts_broadcast
  after insert or update or delete on public.teacher_blackouts
  for each row execute function app.broadcast_availability();

-- Avisos escolares
create table public.announcements (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools(id) on delete cascade,
  title        text not null check (char_length(title) between 3 and 120),
  body         text not null check (char_length(body) between 3 and 4000),
  audience     public.audience not null default 'all',
  pinned       boolean not null default false,
  published_at timestamptz not null default now(),
  expires_at   timestamptz,
  author_id    uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index announcements_school on public.announcements (school_id, published_at desc);

create or replace function app.notify_announcement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform app.notify(p.id, 'announcement', 'Aviso: ' || new.title,
                     left(new.body, 280), '/avisos', null)
  from public.profiles p
  where p.school_id = new.school_id and p.status = 'active'
    and (new.audience = 'all'
         or (new.audience = 'guardians' and p.role = 'guardian')
         or (new.audience = 'teachers' and p.role = 'teacher'));
  return new;
end $$;

create trigger announcements_notify
  after insert on public.announcements
  for each row when (new.published_at <= now() + interval '1 minute')
  execute function app.notify_announcement();

-- Bitácora de acciones administrativas
create table public.audit_log (
  id         bigint generated always as identity primary key,
  school_id  uuid references public.schools(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_school_time on public.audit_log (school_id, created_at desc);

create or replace function app.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row    jsonb := to_jsonb(coalesce(new, old));
  v_school uuid;
begin
  -- Sólo se registran acciones de personal directivo o del sistema
  if auth.uid() is not null and not app.is_admin() then
    return null;
  end if;
  v_school := case when tg_table_name = 'schools' then (v_row ->> 'id')::uuid
                   else coalesce((v_row ->> 'school_id')::uuid, app.school_id()) end;
  insert into public.audit_log (school_id, actor_id, action, entity, entity_id, details)
  values (v_school, auth.uid(), lower(tg_op), tg_table_name, v_row ->> 'id',
          case when tg_op = 'UPDATE'
               then jsonb_build_object('before', to_jsonb(old), 'after', to_jsonb(new))
               else v_row end);
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'schools', 'school_policies', 'school_cycles', 'profiles', 'teachers', 'subjects',
    'grades', 'groups', 'students', 'student_enrollments', 'guardian_students',
    'teacher_assignments', 'school_calendar_events', 'announcements'
  ] loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I
         for each row execute function app.audit()', t || '_audit', t);
  end loop;
end $$;

-- =====================================================================
-- Alta automática de perfiles al registrarse en Supabase Auth.
-- El rol NUNCA se toma de los metadatos del usuario (manipulables): sólo
-- de app_metadata, que únicamente el backend con service_role escribe.
-- =====================================================================
create or replace function app.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role   public.app_role := coalesce((new.raw_app_meta_data ->> 'role')::public.app_role, 'guardian');
  v_school uuid;
  v_name   text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
begin
  v_school := coalesce(
    (new.raw_app_meta_data ->> 'school_id')::uuid,
    (select id from public.schools where slug = new.raw_user_meta_data ->> 'school_slug'),
    (select id from public.schools order by created_at limit 1)
  );
  if v_school is null then
    raise exception 'No hay una escuela configurada.';
  end if;

  if char_length(v_name) < 3 then v_name := v_name || ' (sin nombre)'; end if;

  insert into public.profiles (id, school_id, role, status, full_name, privacy_accepted_at)
  values (
    new.id, v_school, v_role,
    case when v_role = 'guardian' then 'pending'::public.account_status else 'active'::public.account_status end,
    left(v_name, 120),
    case when (new.raw_user_meta_data ->> 'privacy_accepted') = 'true' then now() end
  );
  insert into public.profile_private (id, email, phone)
  values (new.id, new.email,
          nullif(regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9+]', '', 'g'), ''));

  if v_role = 'teacher' then
    insert into public.teachers (id, school_id) values (new.id, v_school);
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function app.handle_new_user();

create or replace function app.sync_user_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profile_private set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function app.sync_user_email();

-- Protege columnas que un usuario no debe poder modificar de su propio perfil
create or replace function app.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or app.is_admin() then
    return new;  -- backend (service_role) o administración
  end if;
  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.school_id is distinct from old.school_id then
    raise exception 'No puedes modificar tu rol, estado o escuela.' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
  for each row execute function app.protect_profile_columns();

-- =====================================================================
-- Vinculación familia ↔ estudiante
-- =====================================================================
create or replace function public.request_student_link(
  p_curp text,
  p_code text,
  p_relationship text default 'tutor'
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_me      public.profiles := app.current_profile();
  v_student uuid;
  v_fails   int;
  v_link    public.guardian_students;
begin
  if v_me.id is null or v_me.role <> 'guardian' or v_me.status = 'suspended' then
    raise exception 'Sólo las cuentas de familia pueden vincular estudiantes.' using errcode = '42501';
  end if;

  select count(*) into v_fails from public.link_attempts
  where guardian_id = v_me.id and not success and created_at > now() - interval '1 hour';
  if v_fails >= 5 then
    raise exception 'Demasiados intentos. Espera una hora o acude a la dirección de la escuela.'
      using errcode = 'P0001', hint = 'rate_limited';
  end if;

  select s.id into v_student
  from public.students s
  join public.student_link_codes c on c.student_id = s.id
  where s.school_id = v_me.school_id and s.is_active
    and s.curp = upper(trim(p_curp))
    and c.code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));

  insert into public.link_attempts (guardian_id, success) values (v_me.id, v_student is not null);

  if v_student is null then
    -- No se lanza excepción para que el intento fallido quede registrado
    -- (limita ataques de fuerza bruta). Mensaje genérico: no revela si la
    -- CURP existe.
    return jsonb_build_object('ok', false, 'error', 'no_match',
      'message', 'Los datos no coinciden con nuestros registros. Verifica la CURP y el código que te entregó la escuela.',
      'attempts_left', greatest(0, 4 - v_fails));
  end if;

  insert into public.guardian_students (school_id, guardian_id, student_id, relationship)
  values (v_me.school_id, v_me.id, v_student,
          case when p_relationship in ('madre', 'padre', 'tutor', 'abuelo', 'abuela', 'otro')
               then p_relationship else 'tutor' end)
  on conflict (guardian_id, student_id) do update
    set status = case when public.guardian_students.status in ('rejected', 'revoked')
                      then 'pending'::public.link_status else public.guardian_students.status end,
        requested_at = now()
  returning * into v_link;
  return jsonb_build_object('ok', true, 'link_id', v_link.id, 'status', v_link.status);
end $$;

create or replace function public.admin_review_link(
  p_link uuid,
  p_approve boolean,
  p_note text default null
) returns public.guardian_students
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_link public.guardian_students;
  v_student text;
begin
  if not app.is_admin() then
    raise exception 'Acción reservada a la dirección.' using errcode = '42501';
  end if;
  update public.guardian_students
     set status = case when p_approve then 'approved'::public.link_status else 'rejected'::public.link_status end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(p_note), '')
   where id = p_link and school_id = app.school_id()
   returning * into v_link;
  if v_link.id is null then
    raise exception 'Solicitud no encontrada.' using errcode = 'P0001';
  end if;

  -- Aprobar un vínculo verifica también la cuenta de la familia
  if p_approve then
    update public.profiles set status = 'active'
     where id = v_link.guardian_id and status = 'pending';
  end if;

  select full_name into v_student from public.students where id = v_link.student_id;
  perform app.notify(v_link.guardian_id, 'link_status',
    case when p_approve then 'Vínculo aprobado' else 'Vínculo no aprobado' end,
    case when p_approve
         then 'La escuela confirmó tu relación con ' || v_student || '. Ya puedes agendar citas con sus docentes.'
         else 'La escuela no pudo validar tu relación con ' || v_student || '. '
              || coalesce('Motivo: ' || nullif(trim(p_note), '') || '. ', '')
              || 'Acude a la dirección para aclararlo.' end,
    '/familia/hijos', null);
  return v_link;
end $$;

create or replace function public.admin_set_account_status(
  p_user uuid,
  p_status public.account_status
) returns public.profiles
language plpgsql volatile security definer set search_path = '' as $$
declare v_p public.profiles;
begin
  if not app.is_admin() then
    raise exception 'Acción reservada a la dirección.' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'No puedes cambiar el estado de tu propia cuenta.' using errcode = 'P0001';
  end if;
  update public.profiles set status = p_status
   where id = p_user and school_id = app.school_id()
   returning * into v_p;
  if v_p.id is null then
    raise exception 'Usuario no encontrado.' using errcode = 'P0001';
  end if;

  -- Si se suspende a un docente, sus citas futuras se cancelan y se avisa.
  if p_status = 'suspended' and v_p.role = 'teacher' then
    perform set_config('app.event_note', 'Cancelada por la dirección: el docente no está disponible.', true);
    update public.appointments
       set status = 'cancelled', awaiting_role = null,
           cancel_reason = 'El docente no está disponible. La dirección te contactará si es necesario.'
     where teacher_id = p_user and status in ('pending', 'confirmed', 'rescheduled') and starts_at > now();
  end if;

  perform app.notify(v_p.id, 'account_status',
    case p_status when 'active' then 'Cuenta verificada' when 'suspended' then 'Cuenta suspendida' else 'Cuenta en revisión' end,
    case p_status when 'active' then 'Tu cuenta fue verificada por la escuela.'
                  when 'suspended' then 'Tu cuenta fue suspendida. Comunícate con la dirección.'
                  else 'Tu cuenta está en revisión.' end,
    null, null);
  return v_p;
end $$;

-- Tutores verificados de un estudiante (para invitaciones del docente)
create or replace function public.student_guardians(p_student uuid)
returns table (guardian_id uuid, full_name text, relationship text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, gs.relationship
  from public.guardian_students gs
  join public.profiles p on p.id = gs.guardian_id
  where gs.student_id = p_student and gs.status = 'approved' and p.status = 'active'
    and (
      (app.is_teacher() and app.teacher_teaches(auth.uid(), p_student))
      or (app.is_admin() and p.school_id = app.school_id())
    )
  order by p.full_name
$$;

-- Docentes que atienden a los hijos de la familia (directorio filtrado)
create or replace function public.my_children_teachers()
returns table (
  student_id uuid, student_name text, group_label text,
  teacher_id uuid, teacher_name text, avatar_path text,
  subject_name text, subject_color text, is_tutor boolean, accepts_requests boolean,
  slot_minutes int
)
language sql stable security definer set search_path = '' as $$
  select s.id, s.full_name,
         g.level || '° ' || gr.name,
         t.id, t.title || ' ' || p.full_name, p.avatar_path,
         sub.name, sub.color, ta.is_tutor, t.accepts_requests, t.slot_minutes
  from public.guardian_students gs
  join public.profiles me on me.id = gs.guardian_id and me.status = 'active'
  join public.students s on s.id = gs.student_id and s.is_active
  join public.student_enrollments se on se.student_id = s.id
  join public.school_cycles c on c.id = se.cycle_id and c.is_current
  join public.groups gr on gr.id = se.group_id
  join public.grades g on g.id = gr.grade_id
  join public.teacher_assignments ta on ta.group_id = se.group_id and ta.cycle_id = c.id
  join public.teachers t on t.id = ta.teacher_id
  join public.profiles p on p.id = t.id and p.status = 'active'
  join public.subjects sub on sub.id = ta.subject_id
  where gs.guardian_id = auth.uid() and gs.status = 'approved'
  order by s.full_name, ta.is_tutor desc, sub.name
$$;

-- =====================================================================
-- Recordatorios (ejecutado por la tarea programada)
-- =====================================================================
create or replace function public.enqueue_due_reminders() returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select a.*, pol.reminder_hours_before
    from public.appointments a
    join public.school_policies pol on pol.school_id = a.school_id
    where a.status in ('confirmed', 'rescheduled')
      and a.reminder_sent_at is null
      and a.starts_at > now()
      and a.starts_at <= now() + make_interval(hours => pol.reminder_hours_before)
    for update of a skip locked
  loop
    perform app.notify(r.guardian_id, 'appointment_reminder', 'Recordatorio de reunión',
      'Tienes una reunión con ' || app.teacher_display_name(r.teacher_id) || ' el '
      || app.fmt_datetime(r.starts_at, app.school_tz(r.school_id)) || ' en ' || r.location
      || '. Folio ' || r.folio || '.', '/familia/citas/' || r.id, r.id);
    perform app.notify(r.teacher_id, 'appointment_reminder', 'Recordatorio de reunión',
      'Reunión con ' || (select full_name from public.profiles where id = r.guardian_id) || ' el '
      || app.fmt_datetime(r.starts_at, app.school_tz(r.school_id)) || '.', '/docente/citas/' || r.id, r.id);
    update public.appointments set reminder_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Las citas que siguen pendientes cuando llega su hora se dan por
-- canceladas para liberar la agenda y mantener estadísticas limpias.
create or replace function public.expire_stale_requests() returns int
language plpgsql volatile security definer set search_path = '' as $$
declare n int;
begin
  perform set_config('app.event_note', 'Cancelada automáticamente: la solicitud no fue respondida a tiempo.', true);
  update public.appointments
     set status = 'cancelled', awaiting_role = null,
         cancel_reason = 'La solicitud no fue respondida antes de la fecha de la reunión.'
   where status in ('pending', 'rescheduled') and starts_at < now();
  get diagnostics n = row_count;
  return n;
end $$;

-- Política de conservación: elimina notificaciones y bitácoras antiguas y
-- anonimiza el texto libre de citas fuera del periodo de conservación.
create or replace function public.apply_retention_policy() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_notif int; v_attempts int; v_appts int; v_deliv int;
begin
  delete from public.notifications where created_at < now() - interval '12 months';
  get diagnostics v_notif = row_count;
  delete from public.notification_deliveries where created_at < now() - interval '3 months' and status in ('sent', 'skipped');
  get diagnostics v_deliv = row_count;
  delete from public.link_attempts where created_at < now() - interval '30 days';
  get diagnostics v_attempts = row_count;

  update public.appointments a
     set reason_text = null, last_message = null, cancel_reason = null
    from public.school_policies p
   where p.school_id = a.school_id
     and a.ends_at < now() - make_interval(months => p.retention_months)
     and (a.reason_text is not null or a.last_message is not null or a.cancel_reason is not null);
  get diagnostics v_appts = row_count;

  delete from public.appointment_notes n
   using public.appointments a, public.school_policies p
   where n.appointment_id = a.id and p.school_id = a.school_id
     and n.kind = 'private'
     and a.ends_at < now() - make_interval(months => p.retention_months);

  return jsonb_build_object('notifications', v_notif, 'deliveries', v_deliv,
                            'link_attempts', v_attempts, 'appointments_anonymized', v_appts);
end $$;

-- =====================================================================
-- Estadísticas institucionales
-- =====================================================================
create or replace function public.admin_stats(
  p_from date,
  p_to date,
  p_grade uuid default null,
  p_group uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_school uuid := app.school_id();
  v_tz     text := app.school_tz(app.school_id());
  v_cycle  uuid := app.current_cycle_id();
  v_result jsonb;
begin
  if not app.is_admin() then
    raise exception 'Acción reservada a la dirección.' using errcode = '42501';
  end if;

  with base as (
    select a.*, g.grade_id
    from public.appointments a
    left join public.groups g on g.id = a.group_id
    where a.school_id = v_school
      and (a.starts_at at time zone v_tz)::date between p_from and p_to
      and (p_grade is null or g.grade_id = p_grade)
      and (p_group is null or a.group_id = p_group)
  ),
  kpi as (
    select
      count(*)                                                    as total,
      count(*) filter (where status in ('confirmed', 'rescheduled', 'attended', 'no_show')) as confirmed,
      count(*) filter (where status = 'attended')                 as attended,
      count(*) filter (where status = 'no_show')                  as no_show,
      count(*) filter (where status = 'cancelled')                as cancelled,
      count(*) filter (where status = 'rejected')                 as rejected,
      count(*) filter (where status = 'pending')                  as pending,
      count(distinct guardian_id)                                 as families,
      count(distinct student_id)                                  as students
    from base
  ),
  by_status as (
    select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) as j
    from (select status, count(*) n from base group by status) s
  ),
  by_reason as (
    select coalesce(jsonb_agg(jsonb_build_object('reason', reason_category, 'total', n) order by n desc), '[]'::jsonb) as j
    from (select reason_category, count(*) n from base group by reason_category) r
  ),
  by_group as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'group_id', x.id, 'label', x.label, 'students', x.students,
             'students_with_meetings', x.with_meetings, 'appointments', x.appts)
             order by x.level, x.name), '[]'::jsonb) as j
    from (
      select gr.id, gd.level, gr.name, gd.level || '° ' || gr.name as label,
             (select count(*) from public.student_enrollments se where se.group_id = gr.id) as students,
             (select count(distinct b.student_id) from base b where b.group_id = gr.id
                and b.status in ('attended', 'confirmed', 'rescheduled')) as with_meetings,
             (select count(*) from base b where b.group_id = gr.id) as appts
      from public.groups gr join public.grades gd on gd.id = gr.grade_id
      where gr.cycle_id = v_cycle
        and (p_grade is null or gr.grade_id = p_grade)
        and (p_group is null or gr.id = p_group)
    ) x
  ),
  monthly as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'month', m, 'total', total, 'attended', attended, 'no_show', no_show, 'cancelled', cancelled)
             order by m), '[]'::jsonb) as j
    from (
      select to_char(date_trunc('month', starts_at at time zone v_tz), 'YYYY-MM') m,
             count(*) total,
             count(*) filter (where status = 'attended') attended,
             count(*) filter (where status = 'no_show') no_show,
             count(*) filter (where status = 'cancelled') cancelled
      from base group by 1
    ) mm
  ),
  without_meetings as (
    select count(*) as n
    from public.student_enrollments se
    join public.groups gr on gr.id = se.group_id
    join public.students s on s.id = se.student_id and s.is_active
    where se.cycle_id = v_cycle
      and (p_grade is null or gr.grade_id = p_grade)
      and (p_group is null or gr.id = p_group)
      and not exists (
        select 1 from public.appointments a
        where a.student_id = se.student_id and a.cycle_id = v_cycle
          and a.status in ('attended', 'confirmed', 'rescheduled')
      )
  ),
  enrolled as (
    select count(*) as n
    from public.student_enrollments se join public.groups gr on gr.id = se.group_id
    where se.cycle_id = v_cycle
      and (p_grade is null or gr.grade_id = p_grade)
      and (p_group is null or gr.id = p_group)
  )
  select jsonb_build_object(
    'kpi', to_jsonb(kpi.*) || jsonb_build_object(
      'attendance_rate', case when kpi.attended + kpi.no_show = 0 then null
                              else round(kpi.attended::numeric * 100 / (kpi.attended + kpi.no_show), 1) end,
      'students_without_meetings', without_meetings.n,
      'enrolled_students', enrolled.n),
    'by_status', by_status.j,
    'by_reason', by_reason.j,
    'by_group', by_group.j,
    'monthly', monthly.j
  ) into v_result
  from kpi, by_status, by_reason, by_group, monthly, without_meetings, enrolled;

  return v_result;
end $$;

create or replace function public.admin_students_without_meetings(p_group uuid default null)
returns table (student_id uuid, full_name text, group_label text, verified_guardians int)
language sql stable security definer set search_path = '' as $$
  select s.id, s.full_name, gd.level || '° ' || gr.name,
         (select count(*)::int from public.guardian_students gs
           where gs.student_id = s.id and gs.status = 'approved')
  from public.student_enrollments se
  join public.school_cycles c on c.id = se.cycle_id and c.is_current
  join public.students s on s.id = se.student_id and s.is_active
  join public.groups gr on gr.id = se.group_id
  join public.grades gd on gd.id = gr.grade_id
  where app.is_admin() and s.school_id = app.school_id()
    and (p_group is null or gr.id = p_group)
    and not exists (
      select 1 from public.appointments a
      where a.student_id = s.id and a.cycle_id = c.id
        and a.status in ('attended', 'confirmed', 'rescheduled')
    )
  order by gd.level, gr.name, s.full_name
$$;
