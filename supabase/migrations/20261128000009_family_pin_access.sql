-- =====================================================================
-- Severo Conecta · 0009 · Acceso sencillo para familias (celular + NIP)
-- ---------------------------------------------------------------------
-- La escuela entrega a cada familia un talón impreso con QR y código.
-- Tener ese papel ES la verificación: el vínculo queda aprobado al
-- momento y la cuenta se activa sin esperar a la dirección.
--   · La familia entra con su celular (10 dígitos) y un NIP de 6 números.
--   · El backend (service_role) crea la cuenta y limita los intentos;
--     la contraseña real en Auth se deriva del NIP con una llave secreta
--     del servidor, por lo que no se puede adivinar atacando Auth directo.
-- =====================================================================

-- 1. Celular de acceso (sólo cuentas de familia creadas con NIP).
alter table public.profile_private
  add column if not exists login_phone text unique
  check (login_phone is null or login_phone ~ '^[0-9]{10}$');

-- 2. Bitácora de intentos para limitar fuerza bruta (sólo service_role).
create table if not exists public.access_attempts (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('pin', 'code', 'pin_ip')),
  key        text not null,
  success    boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists access_attempts_lookup on public.access_attempts (kind, key, created_at desc);
alter table public.access_attempts enable row level security;
revoke all on public.access_attempts from anon, authenticated;

create or replace function public.access_failures(p_kind text, p_key text, p_window interval)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.access_attempts
  where kind = p_kind and key = p_key and not success and created_at > now() - p_window
$$;

create or replace function public.access_log(p_kind text, p_key text, p_success boolean)
returns void language sql volatile security definer set search_path = '' as $$
  insert into public.access_attempts (kind, key, success) values (p_kind, p_key, p_success);
  -- Si entró bien con su NIP, los fallos de ese celular dejan de contar
  -- (no aplica a códigos ni a la IP: un código propio no debe «limpiar» intentos).
  delete from public.access_attempts
  where p_success and p_kind = 'pin' and kind = 'pin' and key = p_key and not success;
  delete from public.access_attempts where created_at < now() - interval '7 days';
$$;

revoke execute on function public.access_failures(text, text, interval) from public, anon, authenticated;
revoke execute on function public.access_log(text, text, boolean) from public, anon, authenticated;
grant execute on function public.access_failures(text, text, interval) to service_role;
grant execute on function public.access_log(text, text, boolean) to service_role;

-- 3. Las funciones de confianza pueden cambiar estado del perfil.
create or replace function app.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or app.is_admin() or current_setting('app.trusted', true) = 'on' then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.school_id is distinct from old.school_id then
    raise exception 'No puedes modificar tu rol, estado o escuela.' using errcode = '42501';
  end if;
  return new;
end $$;

-- 4. Consulta del código del talón (para confirmar «¿Eres familiar de…?»).
create or replace function public.family_code_lookup(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'student_id', s.id,
    'school_id', s.school_id,
    'first_name', split_part(s.full_name, ' ', 1),
    'group', (select g.name || ''  from public.student_enrollments e
              join public.groups g on g.id = e.group_id
              join public.school_cycles c on c.id = e.cycle_id and c.is_current
              where e.student_id = s.id limit 1),
    'grade', (select gr.level from public.student_enrollments e
              join public.groups g on g.id = e.group_id
              join public.grades gr on gr.id = g.grade_id
              join public.school_cycles c on c.id = e.cycle_id and c.is_current
              where e.student_id = s.id limit 1))
  from public.students s
  join public.student_link_codes c on c.student_id = s.id
  where s.is_active
    and c.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;
revoke execute on function public.family_code_lookup(text) from public, anon, authenticated;
grant execute on function public.family_code_lookup(text) to service_role;

-- 5. Termina el alta de una familia creada por el backend.
create or replace function public.family_activate(
  p_user uuid, p_student uuid, p_relationship text, p_phone text, p_email text
) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  select school_id into v_school from public.students where id = p_student;
  perform set_config('app.trusted', 'on', true);
  update public.profiles set status = 'active', school_id = v_school
  where id = p_user and role = 'guardian';
  update public.profile_private
     set login_phone = p_phone,
         phone = p_phone,
         email = coalesce(nullif(lower(trim(p_email)), ''), email),
         notify_email = nullif(trim(coalesce(p_email, '')), '') is not null
   where id = p_user;
  insert into public.guardian_students (school_id, guardian_id, student_id, relationship, status, reviewed_at)
  values (v_school, p_user, p_student,
          case when p_relationship in ('madre', 'padre', 'tutor', 'abuelo', 'abuela', 'otro') then p_relationship else 'tutor' end,
          'approved', now())
  on conflict (guardian_id, student_id) do update set status = 'approved', reviewed_at = now();
end $$;
revoke execute on function public.family_activate(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.family_activate(uuid, uuid, text, text, text) to service_role;

-- 6. Agregar otro hijo desde dentro: el código basta, queda aprobado.
create or replace function public.request_student_link(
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
    and c.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));

  insert into public.link_attempts (guardian_id, success) values (v_me.id, v_student is not null);

  if v_student is null then
    return jsonb_build_object('ok', false, 'error', 'no_match',
      'message', 'El código no es válido. Revisa que lo hayas escrito igual que en el papel que te entregó la escuela.',
      'attempts_left', greatest(0, 4 - v_fails));
  end if;

  insert into public.guardian_students (school_id, guardian_id, student_id, relationship, status, reviewed_at)
  values (v_me.school_id, v_me.id, v_student,
          case when p_relationship in ('madre', 'padre', 'tutor', 'abuelo', 'abuela', 'otro')
               then p_relationship else 'tutor' end,
          'approved', now())
  on conflict (guardian_id, student_id) do update
    set status = case when public.guardian_students.status = 'revoked'
                      then 'revoked'::public.link_status else 'approved'::public.link_status end,
        reviewed_at = now()
  returning * into v_link;

  -- El talón entregado por la escuela verifica también la cuenta.
  if v_me.status = 'pending' then
    perform set_config('app.trusted', 'on', true);
    update public.profiles set status = 'active' where id = v_me.id;
  end if;
  return jsonb_build_object('ok', true, 'link_id', v_link.id, 'status', v_link.status);
end $$;

revoke execute on function public.request_student_link(text, text) from public, anon;
grant execute on function public.request_student_link(text, text) to authenticated, service_role;
