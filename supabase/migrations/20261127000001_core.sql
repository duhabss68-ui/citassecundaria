-- =====================================================================
-- Severo Conecta · 0001 · Núcleo: extensiones, tipos, institución,
-- perfiles, catálogo escolar y estudiantes.
-- =====================================================================
-- Convenciones:
--   * Toda tabla de dominio lleva school_id (multi-escuela desde el día 1).
--   * Las funciones auxiliares de seguridad viven en el esquema `app`,
--     que NO se expone por la API de PostgREST.
--   * Las mutaciones sensibles (citas, vínculos) sólo ocurren mediante
--     funciones RPC SECURITY DEFINER con validación completa.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;

create schema if not exists app;
grant usage on schema app to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.app_role as enum ('admin', 'teacher', 'guardian');
create type public.account_status as enum ('pending', 'active', 'suspended');
create type public.link_status as enum ('pending', 'approved', 'rejected', 'revoked');
create type public.block_kind as enum ('class', 'admin');
create type public.calendar_event_kind as enum ('holiday', 'suspension', 'activity');
create type public.appointment_status as enum (
  'pending', 'confirmed', 'rescheduled', 'cancelled', 'rejected', 'attended', 'no_show'
);
create type public.reason_category as enum (
  'academic', 'behavior', 'attendance', 'activities', 'grades', 'follow_up', 'guidance', 'other'
);
create type public.note_kind as enum ('agreement', 'commitment', 'private');
create type public.audience as enum ('all', 'guardians', 'teachers');

-- ---------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------
create or replace function app.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Código aleatorio legible (sin 0/O/1/I) para folios y códigos de vinculación.
create or replace function app.random_code(p_len int)
returns text language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(p_len);
  result text := '';
begin
  for i in 0 .. p_len - 1 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return result;
end $$;

-- ---------------------------------------------------------------------
-- Institución
-- ---------------------------------------------------------------------
create table public.schools (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name          text not null check (char_length(name) between 3 and 160),
  short_name    text not null check (char_length(short_name) between 2 and 40),
  cct           text,                                   -- Clave de Centro de Trabajo
  address       text,
  phone         text,
  email         text,
  logo_path     text,                                   -- storage: branding/<school>/logo.*
  primary_color text not null default '#1E3A8A' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color  text not null default '#B45309' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  timezone      text not null default 'America/Mexico_City',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger schools_touch before update on public.schools
  for each row execute function app.touch_updated_at();

-- Políticas generales de atención (una fila por escuela)
create table public.school_policies (
  school_id                    uuid primary key references public.schools(id) on delete cascade,
  min_notice_hours             int  not null default 12  check (min_notice_hours between 0 and 168),
  max_advance_days             int  not null default 30  check (max_advance_days between 1 and 120),
  max_pending_per_guardian     int  not null default 3   check (max_pending_per_guardian between 1 and 20),
  max_requests_per_day         int  not null default 5   check (max_requests_per_day between 1 and 50),
  cancel_min_notice_hours      int  not null default 2   check (cancel_min_notice_hours between 0 and 72),
  reminder_hours_before        int  not null default 24  check (reminder_hours_before between 1 and 96),
  allowed_durations            int[] not null default '{10,15,20,30}',
  default_location             text not null default 'Sala de atención a padres de familia',
  attention_guidelines         text not null default 'Preséntate 5 minutos antes con una identificación oficial. Si no puedes asistir, cancela la cita con anticipación para que otra familia pueda aprovechar el espacio.',
  privacy_officer_contact      text,
  retention_months             int  not null default 24  check (retention_months between 6 and 120),
  updated_at                   timestamptz not null default now(),
  constraint allowed_durations_valid check (allowed_durations <@ array[10,15,20,30])
);
create trigger school_policies_touch before update on public.school_policies
  for each row execute function app.touch_updated_at();

-- Ciclos escolares
create table public.school_cycles (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  name        text not null check (name ~ '^\d{4}-\d{4}$'),
  starts_on   date not null,
  ends_on     date not null,
  is_current  boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (school_id, name),
  check (ends_on > starts_on)
);
create unique index school_cycles_one_current on public.school_cycles (school_id) where is_current;

-- ---------------------------------------------------------------------
-- Perfiles
--   profiles          : datos visibles dentro de la institución
--   profile_private   : datos de contacto (correo, teléfono, preferencias)
-- ---------------------------------------------------------------------
create table public.profiles (
  id                  uuid primary key references auth.users(id) on delete cascade,
  school_id           uuid not null references public.schools(id) on delete restrict,
  role                public.app_role not null default 'guardian',
  status              public.account_status not null default 'pending',
  full_name           text not null check (char_length(full_name) between 3 and 120),
  avatar_path         text,
  privacy_accepted_at timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index profiles_school_role on public.profiles (school_id, role);
create trigger profiles_touch before update on public.profiles
  for each row execute function app.touch_updated_at();

create table public.profile_private (
  id                uuid primary key references public.profiles(id) on delete cascade,
  email             text not null,
  phone             text check (phone is null or phone ~ '^\+?[0-9 ()-]{10,20}$'),
  notify_email      boolean not null default true,
  notify_whatsapp   boolean not null default false,
  updated_at        timestamptz not null default now()
);
create trigger profile_private_touch before update on public.profile_private
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------
-- Funciones auxiliares de seguridad (STABLE, SECURITY DEFINER para
-- evitar recursión de RLS al consultar profiles).
-- ---------------------------------------------------------------------
create or replace function app.uid() returns uuid
language sql stable as $$ select auth.uid() $$;

create or replace function app.current_profile()
returns public.profiles language sql stable security definer set search_path = '' as $$
  select p from public.profiles p where p.id = auth.uid()
$$;

create or replace function app.school_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select school_id from public.profiles where id = auth.uid()
$$;

create or replace function app.role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and status = 'active'
$$;

create or replace function app.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and status = 'active')
$$;

create or replace function app.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'teacher' and status = 'active')
$$;

create or replace function app.current_cycle_id(p_school uuid default null) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.school_cycles
  where school_id = coalesce(p_school, (select school_id from public.profiles where id = auth.uid()))
    and is_current
$$;

-- ---------------------------------------------------------------------
-- Catálogo escolar
-- ---------------------------------------------------------------------
create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 80),
  color      text not null default '#2563EB' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id, name)
);

create table public.grades (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  level      smallint not null check (level between 1 and 6),
  name       text not null,
  unique (school_id, level)
);

create table public.groups (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  cycle_id   uuid not null references public.school_cycles(id) on delete cascade,
  grade_id   uuid not null references public.grades(id) on delete restrict,
  name       text not null check (name ~ '^[A-Z0-9]{1,3}$'),
  shift      text not null default 'matutino' check (shift in ('matutino', 'vespertino')),
  created_at timestamptz not null default now(),
  unique (cycle_id, grade_id, name, shift)
);

-- ---------------------------------------------------------------------
-- Docentes
-- ---------------------------------------------------------------------
create table public.teachers (
  id                 uuid primary key references public.profiles(id) on delete cascade,
  school_id          uuid not null references public.schools(id) on delete cascade,
  title              text not null default 'Profr.' check (char_length(title) <= 20),
  bio                text check (char_length(bio) <= 400),
  default_location   text check (char_length(default_location) <= 120),
  slot_minutes       int  not null default 15 check (slot_minutes in (10, 15, 20, 30)),
  accepts_requests   boolean not null default true,
  schedule_file_path text,           -- PDF/imagen del horario original (storage privado)
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger teachers_touch before update on public.teachers
  for each row execute function app.touch_updated_at();

create table public.teacher_assignments (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references public.schools(id) on delete cascade,
  cycle_id    uuid not null references public.school_cycles(id) on delete cascade,
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  subject_id  uuid not null references public.subjects(id) on delete restrict,
  group_id    uuid not null references public.groups(id) on delete cascade,
  is_tutor    boolean not null default false,  -- docente tutor / asesor del grupo
  created_at  timestamptz not null default now(),
  unique (teacher_id, subject_id, group_id)
);
create index teacher_assignments_group on public.teacher_assignments (group_id);

-- ---------------------------------------------------------------------
-- Estudiantes y tutores
-- ---------------------------------------------------------------------
create table public.students (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references public.schools(id) on delete cascade,
  full_name       text not null check (char_length(full_name) between 3 and 120),
  curp            text not null check (curp ~ '^[A-Z]{4}[0-9]{6}[HMX][A-Z]{5}[A-Z0-9][0-9]$'),
  enrollment_code text,                                  -- matrícula
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (school_id, curp)
);
create trigger students_touch before update on public.students
  for each row execute function app.touch_updated_at();

-- Inscripción por ciclo (permite historial entre ciclos)
create table public.student_enrollments (
  student_id uuid not null references public.students(id) on delete cascade,
  cycle_id   uuid not null references public.school_cycles(id) on delete cascade,
  group_id   uuid not null references public.groups(id) on delete restrict,
  primary key (student_id, cycle_id)
);
create index student_enrollments_group on public.student_enrollments (group_id);

-- Código de vinculación institucional (sólo visible para administración)
create table public.student_link_codes (
  student_id  uuid primary key references public.students(id) on delete cascade,
  code        text not null default app.random_code(8),
  created_at  timestamptz not null default now()
);

create table public.guardian_students (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  guardian_id   uuid not null references public.profiles(id) on delete cascade,
  student_id    uuid not null references public.students(id) on delete cascade,
  relationship  text not null default 'tutor' check (relationship in ('madre', 'padre', 'tutor', 'abuelo', 'abuela', 'otro')),
  status        public.link_status not null default 'pending',
  requested_at  timestamptz not null default now(),
  reviewed_by   uuid references public.profiles(id) on delete set null,
  reviewed_at   timestamptz,
  review_note   text,
  unique (guardian_id, student_id)
);
create index guardian_students_student on public.guardian_students (student_id) where status = 'approved';

-- Intentos de vinculación (protección contra enumeración)
create table public.link_attempts (
  id          bigint generated always as identity primary key,
  guardian_id uuid not null references public.profiles(id) on delete cascade,
  success     boolean not null,
  created_at  timestamptz not null default now()
);
create index link_attempts_guardian_time on public.link_attempts (guardian_id, created_at desc);

create or replace function app.is_guardian_of(p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.guardian_students gs
    join public.profiles p on p.id = gs.guardian_id
    where gs.guardian_id = auth.uid() and gs.student_id = p_student
      and gs.status = 'approved' and p.status = 'active'
  )
$$;

-- ¿El docente atiende al estudiante en el ciclo vigente?
create or replace function app.teacher_teaches(p_teacher uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.student_enrollments se
    join public.school_cycles c on c.id = se.cycle_id and c.is_current
    join public.teacher_assignments ta on ta.group_id = se.group_id and ta.cycle_id = se.cycle_id
    where se.student_id = p_student and ta.teacher_id = p_teacher
  )
$$;
