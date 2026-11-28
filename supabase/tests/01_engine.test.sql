-- =====================================================================
-- Pruebas del motor de disponibilidad, reservaciones y RLS.
-- Se ejecutan con scripts/test-db.sh sobre una base desechable.
-- =====================================================================
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema tests;
grant usage on schema tests to authenticated, anon;

create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
end $$;

-- Ejecuta SQL y verifica que falle con el "hint" (código de negocio) esperado
create function tests.expect_error(p_sql text, p_hint text) returns void language plpgsql as $$
declare v_hint text; v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_hint = pg_exception_hint, v_msg = message_text;
    if p_hint is not null and coalesce(v_hint, '') <> p_hint then
      raise exception 'Se esperaba hint "%", se obtuvo "%" (%)', p_hint, v_hint, v_msg;
    end if;
    return;
  end;
  raise exception 'Se esperaba un error (%) y la instrucción tuvo éxito: %', p_hint, p_sql;
end $$;

create function tests.assert(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FALLÓ: %', p_msg; end if;
end $$;
grant execute on all functions in schema tests to authenticated, anon;

-- ---------------------------------------------------------------------
-- Escenario
-- ---------------------------------------------------------------------
-- Ciclo que cubre "hoy" y sin eventos de calendario que interfieran
update public.school_cycles set starts_on = current_date - 60, ends_on = current_date + 200;
delete from public.school_calendar_events;
update public.school_policies set min_notice_hours = 12, max_advance_days = 30,
       max_pending_per_guardian = 3, max_requests_per_day = 5;

-- Martes de la próxima semana (fecha de pruebas) y el miércoles siguiente
create table tests.d as
select (date_trunc('week', current_date + 7))::date + 1 as tue,
       (date_trunc('week', current_date + 7))::date + 2 as wed;
grant select on tests.d to authenticated;

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('10000000-0000-4000-a000-000000000001', 'direccion@test.mx', '{"role":"admin"}', '{"full_name":"Directora Prueba"}'),
  ('20000000-0000-4000-a000-000000000001', 'docente1@test.mx', '{"role":"teacher"}', '{"full_name":"Laura Méndez"}'),
  ('20000000-0000-4000-a000-000000000002', 'docente2@test.mx', '{"role":"teacher"}', '{"full_name":"Jorge Ruiz"}'),
  ('30000000-0000-4000-a000-000000000001', 'mama1@test.mx', '{}', '{"full_name":"Ana Torres","phone":"+52 55 1234 5678","role":"admin"}'),
  ('30000000-0000-4000-a000-000000000002', 'papa2@test.mx', '{}', '{"full_name":"Luis Pérez"}'),
  ('30000000-0000-4000-a000-000000000003', 'tutor3@test.mx', '{}', '{"full_name":"Rosa Díaz"}');

select tests.assert(
  (select role = 'guardian' and status = 'pending' from public.profiles where id = '30000000-0000-4000-a000-000000000001'),
  'El rol en raw_user_meta_data NO debe otorgar privilegios (escalamiento de privilegios)');
select tests.assert(
  (select count(*) = 2 from public.teachers), 'Los docentes se dan de alta automáticamente');

insert into public.groups (id, school_id, cycle_id, grade_id, name)
select '40000000-0000-4000-a000-00000000001a', s.id, c.id, g.id, 'A'
from public.schools s join public.school_cycles c on c.school_id = s.id
join public.grades g on g.school_id = s.id and g.level = 1;
insert into public.groups (id, school_id, cycle_id, grade_id, name)
select '40000000-0000-4000-a000-00000000001b', s.id, c.id, g.id, 'B'
from public.schools s join public.school_cycles c on c.school_id = s.id
join public.grades g on g.school_id = s.id and g.level = 1;

insert into public.students (id, school_id, full_name, curp) values
  ('50000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-000000000001', 'Sofía Torres', 'TOAS120304MDFRNFA1'),
  ('50000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-000000000001', 'Diego Pérez', 'PEDD120506HDFRZGA2'),
  ('50000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-000000000001', 'Mateo Díaz', 'DIMM120708HDFZTTA3');
insert into public.student_enrollments (student_id, cycle_id, group_id) values
  ('50000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1', '40000000-0000-4000-a000-00000000001a'),
  ('50000000-0000-4000-a000-000000000002', '00000000-0000-4000-a000-0000000000c1', '40000000-0000-4000-a000-00000000001a'),
  ('50000000-0000-4000-a000-000000000003', '00000000-0000-4000-a000-0000000000c1', '40000000-0000-4000-a000-00000000001b');
insert into public.student_link_codes (student_id, code) values
  ('50000000-0000-4000-a000-000000000001', 'ABCD2345'),
  ('50000000-0000-4000-a000-000000000002', 'EFGH6789'),
  ('50000000-0000-4000-a000-000000000003', 'JKLM2345');

-- Docente 1 imparte Matemáticas en 1°A; Docente 2 en 1°B
insert into public.teacher_assignments (school_id, cycle_id, teacher_id, subject_id, group_id)
select '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
       '20000000-0000-4000-a000-000000000001', id, '40000000-0000-4000-a000-00000000001a'
from public.subjects where name = 'Matemáticas';
insert into public.teacher_assignments (school_id, cycle_id, teacher_id, subject_id, group_id)
select '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
       '20000000-0000-4000-a000-000000000002', id, '40000000-0000-4000-a000-00000000001b'
from public.subjects where name = 'Matemáticas';

-- ---------------------------------------------------------------------
-- Horario del docente 1 (como el propio docente, bajo RLS)
-- ---------------------------------------------------------------------
select tests.login('20000000-0000-4000-a000-000000000001');
set role authenticated;

insert into public.teacher_workdays (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at)
select '00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
       '20000000-0000-4000-a000-000000000001', wd, '07:00', '14:00'
from generate_series(1, 5) wd;

-- Martes: clase 07:00-09:00, admin 11:00-12:00
insert into public.teacher_schedule_blocks (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at, kind)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
        '20000000-0000-4000-a000-000000000001', 2, '07:00', '09:00', 'class'),
       ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
        '20000000-0000-4000-a000-000000000001', 2, '11:00', '12:00', 'admin');

-- Bloques empalmados son rechazados
select tests.expect_error($$
  insert into public.teacher_schedule_blocks (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at, kind)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
          '20000000-0000-4000-a000-000000000001', 2, '08:30', '09:30', 'class') $$, null);

-- Horario de atención dentro de una clase: rechazado
select tests.expect_error($$
  insert into public.office_hours (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
          '20000000-0000-4000-a000-000000000001', 2, '08:00', '09:30') $$, 'overlaps_block');
-- Fuera de jornada: rechazado
select tests.expect_error($$
  insert into public.office_hours (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
          '20000000-0000-4000-a000-000000000001', 2, '13:30', '15:00') $$, 'outside_workday');

-- Horas libres 09:00-11:00: el docente autoriza sólo 09:00-10:00
insert into public.office_hours (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at, location)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
        '20000000-0000-4000-a000-000000000001', 2, '09:00', '10:00', 'Aula 12');
update public.teachers set slot_minutes = 15 where id = '20000000-0000-4000-a000-000000000001';

-- Un docente no puede escribir el horario de otro
select tests.expect_error($$
  insert into public.office_hours (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
          '20000000-0000-4000-a000-000000000002', 3, '09:00', '10:00') $$, null);
reset role;

-- ---------------------------------------------------------------------
-- Vinculación familia ↔ estudiante
-- ---------------------------------------------------------------------
select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.assert((select public.request_student_link('XXXX0000') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select public.request_student_link('abcd-2345', 'madre');
reset role;
-- El talón de la escuela es la verificación: vínculo aprobado y cuenta activa al momento
select tests.assert((select status = 'approved' from public.guardian_students
  where guardian_id = '30000000-0000-4000-a000-000000000001'), 'Código válido aprueba el vínculo al momento');
select tests.assert((select status = 'active' from public.profiles where id = '30000000-0000-4000-a000-000000000001'),
  'Código válido activa la cuenta de familia');
select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.assert((select count(*) = 1 from public.students), 'La familia ve sólo a su hijo vinculado');
-- No puede leer el horario laboral del docente
select tests.assert((select count(*) = 0 from public.teacher_schedule_blocks), 'Familia no ve bloques de clase');
select tests.assert((select count(*) = 0 from public.office_hours), 'Familia no ve tabla de horarios');
reset role;

-- Rate limiting de vinculación
select tests.login('30000000-0000-4000-a000-000000000003');
set role authenticated;
select tests.assert((select public.request_student_link('BAD00001') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select tests.assert((select public.request_student_link('BAD00002') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select tests.assert((select public.request_student_link('BAD00003') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select tests.assert((select public.request_student_link('BAD00004') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select tests.assert((select public.request_student_link('BAD00005') ->> 'error') = 'no_match', 'Código incorrecto rechazado');
select tests.expect_error($$ select public.request_student_link('JKLM2345') $$, 'rate_limited');
reset role;

-- La familia no puede auto-aprobarse
select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.expect_error($$ select public.admin_review_link((select id from public.guardian_students limit 1), true) $$, null);
select tests.expect_error($$ update public.profiles set status = 'suspended' where id = auth.uid() $$, null);
-- Las funciones del alta con NIP son exclusivas del servidor
select tests.expect_error($$ select public.family_code_lookup('ABCD2345') $$, null);
select tests.expect_error($$ select public.family_activate(auth.uid(), '50000000-0000-4000-a000-000000000001', 'madre', '5512345678', null) $$, null);
select tests.expect_error($$ select public.access_log('pin', 'x', true) $$, null);
select tests.expect_error($$ select * from public.access_attempts $$, null);
reset role;

-- Dirección aprueba (activa la cuenta)
select tests.login('10000000-0000-4000-a000-000000000001');
set role authenticated;
select public.admin_review_link(id, true) from public.guardian_students
 where guardian_id = '30000000-0000-4000-a000-000000000001';
reset role;
select tests.assert((select status = 'active' from public.profiles where id = '30000000-0000-4000-a000-000000000001'),
  'Aprobar vínculo activa la cuenta');

-- Segunda familia vinculada a Diego (1°A)
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
select public.request_student_link('EFGH6789', 'padre');
reset role;
select tests.login('10000000-0000-4000-a000-000000000001');
set role authenticated;
select public.admin_review_link(id, true) from public.guardian_students
 where guardian_id = '30000000-0000-4000-a000-000000000002';
reset role;

-- ---------------------------------------------------------------------
-- Disponibilidad
-- ---------------------------------------------------------------------
select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;

select tests.assert((select count(*) = 1 from public.students), 'Familia ve sólo a su hijo');
select tests.assert((select count(*) = 1 from public.my_children_teachers()), 'Directorio filtrado por docentes de sus hijos');

select tests.assert(
  (select count(*) = 4 from public.get_available_slots('20000000-0000-4000-a000-000000000001',
     '50000000-0000-4000-a000-000000000001', (select tue from tests.d), (select tue from tests.d))),
  'Martes 09:00-10:00 en bloques de 15 min = 4 espacios');
select tests.assert(
  (select count(*) = 0 from public.get_available_slots('20000000-0000-4000-a000-000000000001',
     '50000000-0000-4000-a000-000000000001', (select wed from tests.d), (select wed from tests.d))),
  'Las horas libres sin autorizar NO son disponibles (miércoles sin horario de atención)');
-- No puede consultar a un docente que no atiende a su hijo
select tests.expect_error($$
  select * from public.get_available_slots('20000000-0000-4000-a000-000000000002',
    '50000000-0000-4000-a000-000000000001', (select tue from tests.d), (select tue from tests.d)) $$, null);
-- Ni usar al hijo de otra familia
select tests.expect_error($$
  select * from public.get_available_slots('20000000-0000-4000-a000-000000000001',
    '50000000-0000-4000-a000-000000000002', (select tue from tests.d), (select tue from tests.d)) $$, null);

-- ---------------------------------------------------------------------
-- Reservación
-- ---------------------------------------------------------------------
-- Hora no ofrecida (09:05) → rechazada
select tests.expect_error(format($$
  select public.request_appointment('50000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
    (%L::date + time '09:05') at time zone 'America/Mexico_City', 'academic', 'x') $$, (select tue from tests.d)), 'not_offered');
-- Durante clase → class_time
select tests.expect_error(format($$
  select public.request_appointment('50000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
    (%L::date + time '08:00') at time zone 'America/Mexico_City', 'academic', 'x') $$, (select tue from tests.d)), 'class_time');
-- Fuera de jornada → outside_workday
select tests.expect_error(format($$
  select public.request_appointment('50000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
    (%L::date + time '16:00') at time zone 'America/Mexico_City', 'academic', 'x') $$, (select tue from tests.d)), 'outside_workday');

-- Reserva válida 09:15
create temp table t_appt as
select * from public.request_appointment('50000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
  ((select tue from tests.d) + time '09:15') at time zone 'America/Mexico_City', 'academic', 'Bajas calificaciones');
select tests.assert((select status = 'pending' and awaiting_role = 'teacher' and folio like 'SC-%' from t_appt), 'Cita pendiente con folio');
select tests.assert(
  (select count(*) = 3 from public.get_available_slots('20000000-0000-4000-a000-000000000001',
     '50000000-0000-4000-a000-000000000001', (select tue from tests.d), (select tue from tests.d))),
  'El espacio reservado deja de ofrecerse');
-- Duplicado con el mismo docente
select tests.expect_error(format($$
  select public.request_appointment('50000000-0000-4000-a000-000000000001', '20000000-0000-4000-a000-000000000001',
    (%L::date + time '09:30') at time zone 'America/Mexico_City', 'academic', 'x') $$, (select tue from tests.d)), 'duplicate_active');
-- No puede modificar citas directamente
select tests.expect_error($$ update public.appointments set status = 'confirmed' $$, null);
select tests.expect_error($$ insert into public.appointments (school_id) values ('00000000-0000-4000-a000-000000000001') $$, null);
-- No puede responder (espera al docente)
select tests.expect_error($$ select public.respond_appointment((select id from t_appt), true) $$, 'not_awaiting');
reset role;

-- Otra familia intenta el mismo horario → taken
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
select tests.assert((select count(*) = 0 from public.appointments), 'Una familia no ve citas de otras familias');
select tests.expect_error(format($$
  select public.request_appointment('50000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000001',
    (%L::date + time '09:15') at time zone 'America/Mexico_City', 'behavior', null) $$, (select tue from tests.d)), 'taken');
select public.request_appointment('50000000-0000-4000-a000-000000000002', '20000000-0000-4000-a000-000000000001',
    ((select tue from tests.d) + time '09:30') at time zone 'America/Mexico_City', 'behavior', null);
reset role;

-- La restricción de exclusión impide dobles reservaciones aun saltándose las RPC
select tests.expect_error(format($$
  insert into public.appointments (school_id, cycle_id, folio, teacher_id, guardian_id, student_id, starts_at, ends_at,
    initiated_by, reason_category, location)
  values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1', 'SC-TEST-1',
    '20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000002', '50000000-0000-4000-a000-000000000002',
    (%1$L::date + time '09:20') at time zone 'America/Mexico_City', (%1$L::date + time '09:35') at time zone 'America/Mexico_City',
    'guardian', 'other', 'x') $$, (select tue from tests.d)), null);

-- ---------------------------------------------------------------------
-- Respuesta del docente, notificaciones e historial
-- ---------------------------------------------------------------------
select tests.login('20000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.assert((select count(*) = 2 from public.appointments), 'Docente ve sus citas');
select tests.assert((select count(*) >= 2 from public.notifications where kind = 'appointment_requested'), 'Docente recibe notificaciones');
select tests.expect_error($$ select public.respond_appointment((select id from t_appt), false, '') $$, 'message_required');
select public.respond_appointment((select id from t_appt), true, 'Nos vemos en el aula 12');
-- Contacto de la familia visible para el docente con cita
select tests.assert((select count(*) = 2 from public.profile_private where id <> auth.uid()), 'Docente ve contacto de familias con cita');
-- Reprogramación del docente a horario de clase → rechazada
select tests.expect_error(format($$
  select public.reschedule_appointment((select id from t_appt),
    (%L::date + time '07:30') at time zone 'America/Mexico_City', 'cambio') $$, (select tue from tests.d)), 'class_time');
-- Reprogramación del docente a hora libre (10:30, fuera de atención pero libre) → permitida
select public.reschedule_appointment((select id from t_appt),
    ((select tue from tests.d) + time '10:30') at time zone 'America/Mexico_City', 'Me surgió una junta');
-- Acuerdos: privado nunca compartido
select tests.expect_error($$
  insert into public.appointment_notes (appointment_id, author_id, kind, body, shared_with_guardian)
  values ((select id from t_appt), auth.uid(), 'private', 'nota', true) $$, null);
insert into public.appointment_notes (appointment_id, author_id, kind, body, shared_with_guardian)
values ((select id from t_appt), auth.uid(), 'private', 'Observación privada del docente', false),
       ((select id from t_appt), auth.uid(), 'agreement', 'Revisar tareas diariamente', true);
reset role;

select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.assert((select status = 'rescheduled' and awaiting_role = 'guardian' from public.appointments where id = (select id from t_appt)),
  'La reprogramación del docente espera a la familia');
select tests.assert((select count(*) = 1 from public.appointment_notes), 'La familia sólo ve acuerdos compartidos');
select tests.assert((select count(*) >= 3 from public.appointment_events where appointment_id = (select id from t_appt)), 'Historial de cambios');
select public.respond_appointment((select id from t_appt), true);
select tests.assert((select status = 'confirmed' from public.appointments where id = (select id from t_appt)), 'Familia confirma');
-- Docente 2 (que no atiende a su hijo): su perfil es visible en directorio pero no su horario
reset role;

-- ---------------------------------------------------------------------
-- Calendario escolar y bloqueos
-- ---------------------------------------------------------------------
insert into public.school_calendar_events (school_id, title, kind, starts_on, ends_on)
values ('00000000-0000-4000-a000-000000000001', 'Suspensión de prueba', 'suspension',
        (select tue from tests.d), (select tue from tests.d));
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
select tests.assert(
  (select count(*) = 0 from public.get_available_slots('20000000-0000-4000-a000-000000000001',
     '50000000-0000-4000-a000-000000000002', (select tue from tests.d), (select tue from tests.d))),
  'Sin espacios en día de suspensión');
reset role;
delete from public.school_calendar_events where title = 'Suspensión de prueba';

-- Suspensión parcial (09:00-09:30)
insert into public.school_calendar_events (school_id, title, kind, starts_on, ends_on, starts_at, ends_at)
values ('00000000-0000-4000-a000-000000000001', 'Honores', 'activity',
        (select tue from tests.d), (select tue from tests.d), '09:00', '09:30');
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
-- 09:00-10:00: 09:00 y 09:15 bloqueados por actividad, 09:30 ocupado por su propia cita → queda 09:45
select tests.assert(
  (select count(*) = 1 from public.get_available_slots('20000000-0000-4000-a000-000000000001',
     '50000000-0000-4000-a000-000000000002', (select tue from tests.d), (select tue from tests.d))),
  'Actividad parcial bloquea sólo su franja');
reset role;
delete from public.school_calendar_events where title = 'Honores';

select tests.login('20000000-0000-4000-a000-000000000001');
set role authenticated;
insert into public.teacher_blackouts (school_id, teacher_id, starts_at, ends_at, reason)
values ('00000000-0000-4000-a000-000000000001', auth.uid(),
        ((select tue from tests.d) + time '09:00') at time zone 'America/Mexico_City',
        ((select tue from tests.d) + time '09:30') at time zone 'America/Mexico_City', 'Curso');
select tests.assert(
  (select count(*) = 1 from public.get_available_slots(auth.uid(), null, (select tue from tests.d), (select tue from tests.d))),
  'El bloqueo del docente retira los espacios');
-- Clase nueva encima del horario de atención lo desactiva
insert into public.teacher_schedule_blocks (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at, kind)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1', auth.uid(), 2, '09:45', '10:00', 'class');
select tests.assert((select not is_active from public.office_hours where teacher_id = auth.uid()),
  'Un horario de atención empalmado con una nueva clase se desactiva');
reset role;

-- ---------------------------------------------------------------------
-- Cancelación, asistencia y estadísticas
-- ---------------------------------------------------------------------
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
select public.cancel_appointment((select id from public.appointments limit 1), 'Trabajo');
select tests.assert((select status = 'cancelled' from public.appointments limit 1), 'Familia cancela');
reset role;

-- Cita pasada para registrar asistencia (se inserta como sistema)
insert into public.appointments (school_id, cycle_id, folio, teacher_id, guardian_id, student_id, group_id,
  starts_at, ends_at, status, initiated_by, reason_category, location)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1', 'SC-PAST-01',
  '20000000-0000-4000-a000-000000000001', '30000000-0000-4000-a000-000000000001', '50000000-0000-4000-a000-000000000001',
  '40000000-0000-4000-a000-00000000001a', now() - interval '2 hours', now() - interval '105 minutes',
  'confirmed', 'guardian', 'grades', 'Aula 12');

select tests.login('20000000-0000-4000-a000-000000000002');
set role authenticated;
select tests.expect_error($$ select public.mark_attendance((select id from public.appointments where folio = 'SC-PAST-01'), true) $$, null);
reset role;
select tests.login('20000000-0000-4000-a000-000000000001');
set role authenticated;
select public.mark_attendance(id, true) from public.appointments where folio = 'SC-PAST-01';
select tests.expect_error($$ select public.mark_attendance((select id from t_appt), true) $$, 'too_early');
reset role;

select tests.login('30000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.expect_error($$ select public.admin_stats(current_date - 30, current_date + 30) $$, null);
select tests.assert((select count(*) = 0 from public.audit_log), 'Familias no leen la bitácora');
reset role;

select tests.login('10000000-0000-4000-a000-000000000001');
set role authenticated;
select tests.assert(
  (select (s -> 'kpi' ->> 'attended')::int = 1 and (s -> 'kpi' ->> 'attendance_rate')::numeric = 100
     from public.admin_stats(current_date - 30, current_date + 30) s),
  'Estadísticas institucionales');
select tests.assert((select count(*) = 2 from public.admin_students_without_meetings()), 'Estudiantes sin reuniones');
select tests.assert((select count(*) > 0 from public.audit_log), 'Bitácora de acciones administrativas');
select tests.assert((select count(*) = 0 from public.appointment_notes where kind = 'private'), 'Dirección no ve notas privadas');
reset role;

-- Anónimo: sin acceso a tablas
set role anon;
select tests.expect_error($$ select * from public.profiles $$, null);
select tests.expect_error($$ select * from public.appointments $$, null);
reset role;

-- Recordatorios y expiración
select public.enqueue_due_reminders();
select public.expire_stale_requests();
select public.apply_retention_policy();

-- Suspender docente cancela sus citas futuras
select tests.login('10000000-0000-4000-a000-000000000001');
set role authenticated;
select public.admin_set_account_status('20000000-0000-4000-a000-000000000001', 'suspended');
reset role;
select tests.assert((select count(*) = 0 from public.appointments
  where teacher_id = '20000000-0000-4000-a000-000000000001' and status in ('pending','confirmed','rescheduled')),
  'Suspender a un docente cancela sus citas futuras');

-- Estudiantes sin CURP: vinculación sólo con código institucional
insert into public.students (id, school_id, full_name) values
  ('50000000-0000-4000-a000-000000000009', '00000000-0000-4000-a000-000000000001', 'Sin Curp Alumno');
insert into public.student_link_codes (student_id, code) values ('50000000-0000-4000-a000-000000000009', 'NCRP2345');
select tests.login('30000000-0000-4000-a000-000000000002');
set role authenticated;
select tests.assert((select public.request_student_link('ncrp-2345', 'padre') ->> 'ok') = 'true', 'Vinculación sólo con código (sin CURP)');
reset role;

-- Alta con NIP desde el servidor (service_role)
grant usage on schema tests to service_role;
grant execute on all functions in schema tests to service_role;
set role service_role;
select tests.assert((select public.family_code_lookup('ncrp 2345') ->> 'first_name') = 'Sin', 'Consulta del código del talón');
select tests.assert((select public.family_code_lookup('ZZZZ9999')) is null, 'Código inexistente no devuelve datos');
select public.access_log('pin', '5500000000', false);
select public.access_log('pin', '5500000000', false);
select tests.assert(public.access_failures('pin', '5500000000', interval '15 minutes') = 2, 'Cuenta intentos fallidos');
select public.access_log('pin', '5500000000', true);
select tests.assert(public.access_failures('pin', '5500000000', interval '15 minutes') = 0, 'Entrar bien limpia los fallos');
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('30000000-0000-4000-a000-000000000009', '5511112222@familia.severoconecta.invalid', '{"full_name":"Mamá Con Nip"}');
set role service_role;
select public.family_activate('30000000-0000-4000-a000-000000000009', '50000000-0000-4000-a000-000000000009', 'madre', '5511112222', '');
reset role;
select tests.assert((select p.status = 'active' and pp.login_phone = '5511112222' and not pp.notify_email
  from public.profiles p join public.profile_private pp using (id) where p.id = '30000000-0000-4000-a000-000000000009'),
  'Alta con NIP: cuenta activa, celular de acceso y sin correo');
select tests.assert((select status = 'approved' from public.guardian_students where guardian_id = '30000000-0000-4000-a000-000000000009'),
  'Alta con NIP: vínculo aprobado');

\echo '  ✓ motor de disponibilidad, reservaciones, RLS y estadísticas'
