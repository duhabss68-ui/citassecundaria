-- =====================================================================
-- Severo Conecta · 0008 · Vinculación sin CURP y endurecimiento
-- ---------------------------------------------------------------------
-- La escuela decidió no almacenar la CURP de los estudiantes. El acceso
-- de las familias se controla con el código institucional de 8
-- caracteres (32^8 ≈ 1.1 billones de combinaciones, con límite de 5
-- intentos fallidos por hora) más la aprobación de la dirección.
-- =====================================================================

-- 1. La CURP deja de ser obligatoria (la columna se conserva vacía por
--    compatibilidad; ninguna pantalla la solicita).
alter table public.students alter column curp drop not null;
update public.students set curp = null;

-- Evita duplicar matrículas dentro de la escuela cuando se capturan.
create unique index if not exists students_school_enrollment_code
  on public.students (school_id, enrollment_code) where enrollment_code is not null;

-- 2. Nueva vinculación: sólo con el código institucional.
drop function if exists public.request_student_link(text, text, text);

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

  -- El intento queda registrado (no se lanza excepción) para limitar la
  -- fuerza bruta; el mensaje es genérico.
  insert into public.link_attempts (guardian_id, success) values (v_me.id, v_student is not null);

  if v_student is null then
    return jsonb_build_object('ok', false, 'error', 'no_match',
      'message', 'El código no es válido. Revisa que lo hayas escrito igual que en el papel que te entregó la escuela.',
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

revoke execute on function public.request_student_link(text, text) from public, anon;
grant execute on function public.request_student_link(text, text) to authenticated, service_role;

-- 3. Ruta de búsqueda fija en funciones auxiliares (aviso del linter de Supabase).
alter function app.touch_updated_at() set search_path = '';
alter function app.random_code(int) set search_path = '';
alter function app.uid() set search_path = '';
alter function app.day_range(time, time) set search_path = '';
alter function app.fmt_datetime(timestamptz, text) set search_path = '';
alter function app.conflict_message(text) set search_path = '';
alter function app.raise_conflict(text) set search_path = '';
alter function app.lock_teacher(uuid) set search_path = '';
