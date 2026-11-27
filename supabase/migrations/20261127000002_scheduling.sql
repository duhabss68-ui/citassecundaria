-- =====================================================================
-- Severo Conecta · 0002 · Horarios, disponibilidad y calendario escolar
-- =====================================================================
-- Modelo de disponibilidad (de mayor a menor jerarquía):
--
--   jornada laboral (teacher_workdays)
--     └─ bloques ocupados (teacher_schedule_blocks: clase | administrativa)
--     └─ horas libres = jornada − bloques ocupados   (calculado, no se guarda)
--          └─ horarios de atención autorizados (office_hours)
--               ⊆ horas libres — lo valida un trigger; el docente los
--               habilita expresamente, nunca de forma automática.
--   restricciones por fecha:
--     · calendario escolar (festivos, suspensiones, actividades que bloquean)
--     · bloqueos temporales del docente (teacher_blackouts)
--     · citas activas (exclusión por rango en appointments)
-- =====================================================================

-- Rango de tiempo dentro de un día, como tsrange sobre una fecha ancla.
create or replace function app.day_range(p_start time, p_end time)
returns tsrange language sql immutable parallel safe as $$
  select tsrange(date '2000-01-03' + p_start, date '2000-01-03' + p_end, '[)')
$$;

-- Jornada laboral por día de la semana (ISO: 1 = lunes … 5 = viernes)
create table public.teacher_workdays (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  cycle_id    uuid not null references public.school_cycles(id) on delete cascade,
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 6),
  starts_at   time not null,
  ends_at     time not null,
  check (ends_at > starts_at),
  unique (teacher_id, cycle_id, weekday)
);

-- Bloques ocupados: horas frente a grupo y horas administrativas
create table public.teacher_schedule_blocks (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  cycle_id    uuid not null references public.school_cycles(id) on delete cascade,
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 6),
  starts_at   time not null,
  ends_at     time not null,
  kind        public.block_kind not null,
  group_id    uuid references public.groups(id) on delete set null,
  subject_id  uuid references public.subjects(id) on delete set null,
  label       text check (char_length(label) <= 80),
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  constraint schedule_blocks_no_overlap exclude using gist (
    teacher_id with =, cycle_id with =, weekday with =,
    app.day_range(starts_at, ends_at) with &&
  )
);
create index schedule_blocks_teacher on public.teacher_schedule_blocks (teacher_id, cycle_id, weekday);

-- Horarios de atención autorizados expresamente por el docente
create table public.office_hours (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  cycle_id    uuid not null references public.school_cycles(id) on delete cascade,
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  weekday     smallint not null check (weekday between 1 and 6),
  starts_at   time not null,
  ends_at     time not null,
  location    text check (char_length(location) <= 120),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at >= interval '10 minutes'),
  constraint office_hours_no_overlap exclude using gist (
    teacher_id with =, cycle_id with =, weekday with =,
    app.day_range(starts_at, ends_at) with &&
  )
);

-- Un horario de atención debe estar dentro de la jornada y no tocar
-- ninguna clase ni hora administrativa.
create or replace function app.validate_office_hours()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.teacher_workdays w
    where w.teacher_id = new.teacher_id and w.cycle_id = new.cycle_id
      and w.weekday = new.weekday
      and w.starts_at <= new.starts_at and w.ends_at >= new.ends_at
  ) then
    raise exception 'El horario de atención debe estar dentro de tu jornada laboral.'
      using errcode = 'P0001', hint = 'outside_workday';
  end if;

  if exists (
    select 1 from public.teacher_schedule_blocks b
    where b.teacher_id = new.teacher_id and b.cycle_id = new.cycle_id
      and b.weekday = new.weekday
      and app.day_range(b.starts_at, b.ends_at) && app.day_range(new.starts_at, new.ends_at)
  ) then
    raise exception 'El horario de atención se empalma con una clase u hora administrativa.'
      using errcode = 'P0001', hint = 'overlaps_block';
  end if;
  return new;
end $$;

-- Si se registra una clase/hora administrativa encima de un horario de
-- atención, el horario de atención se desactiva (nunca se ofrecen
-- espacios que ya no son libres).
create or replace function app.deactivate_conflicting_office_hours()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.office_hours oh
     set is_active = false
   where oh.teacher_id = new.teacher_id and oh.cycle_id = new.cycle_id
     and oh.weekday = new.weekday and oh.is_active
     and app.day_range(oh.starts_at, oh.ends_at) && app.day_range(new.starts_at, new.ends_at);
  return new;
end $$;

-- La validación sólo corre para filas activas y cuando cambian los
-- tiempos: así la desactivación automática no es rechazada.
create trigger office_hours_validate
  before insert or update of weekday, starts_at, ends_at, teacher_id, cycle_id, is_active on public.office_hours
  for each row when (new.is_active)
  execute function app.validate_office_hours();

create trigger schedule_blocks_deactivate_office_hours
  after insert or update on public.teacher_schedule_blocks
  for each row execute function app.deactivate_conflicting_office_hours();

-- Bloqueos temporales del docente (fechas u horas concretas)
create table public.teacher_blackouts (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  reason      text check (char_length(reason) <= 160),
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index teacher_blackouts_range on public.teacher_blackouts using gist (teacher_id, tstzrange(starts_at, ends_at));

-- Calendario escolar: festivos, suspensiones y actividades
create table public.school_calendar_events (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  title               text not null check (char_length(title) between 3 and 120),
  kind                public.calendar_event_kind not null,
  starts_on           date not null,
  ends_on             date not null,
  starts_at           time,          -- null = todo el día
  ends_at             time,
  blocks_appointments boolean not null default true,
  description         text check (char_length(description) <= 500),
  created_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  check (ends_on >= starts_on),
  check ((starts_at is null) = (ends_at is null)),
  check (starts_at is null or ends_at > starts_at)
);
create index calendar_events_dates on public.school_calendar_events (school_id, starts_on, ends_on);
