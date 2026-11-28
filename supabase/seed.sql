-- =====================================================================
-- Severo Conecta · Datos institucionales iniciales
-- Idempotente: puede ejecutarse varias veces.
-- Las fechas del calendario son referenciales: la dirección debe
-- verificarlas contra el calendario oficial de la SEP del ciclo vigente.
-- =====================================================================

insert into public.schools (id, slug, name, short_name, cct, primary_color, accent_color, timezone)
values ('00000000-0000-4000-a000-000000000001', 'fsm',
        'Escuela Secundaria Francisco Severo Maldonado', 'Severo Maldonado',
        null, '#1E4D3E', '#5A3E9E', 'America/Mexico_City')
on conflict (id) do nothing;

insert into public.school_policies (school_id)
values ('00000000-0000-4000-a000-000000000001')
on conflict (school_id) do nothing;

insert into public.school_cycles (id, school_id, name, starts_on, ends_on, is_current)
values ('00000000-0000-4000-a000-0000000000c1', '00000000-0000-4000-a000-000000000001',
        '2026-2027', '2026-08-31', '2027-07-15', true)
on conflict (id) do nothing;

insert into public.grades (school_id, level, name) values
  ('00000000-0000-4000-a000-000000000001', 1, 'Primer grado'),
  ('00000000-0000-4000-a000-000000000001', 2, 'Segundo grado'),
  ('00000000-0000-4000-a000-000000000001', 3, 'Tercer grado')
on conflict (school_id, level) do nothing;

insert into public.subjects (school_id, name, color) values
  ('00000000-0000-4000-a000-000000000001', 'Español', '#DC2626'),
  ('00000000-0000-4000-a000-000000000001', 'Matemáticas', '#2563EB'),
  ('00000000-0000-4000-a000-000000000001', 'Inglés', '#7C3AED'),
  ('00000000-0000-4000-a000-000000000001', 'Ciencias (Biología)', '#16A34A'),
  ('00000000-0000-4000-a000-000000000001', 'Ciencias (Física)', '#0891B2'),
  ('00000000-0000-4000-a000-000000000001', 'Ciencias (Química)', '#0D9488'),
  ('00000000-0000-4000-a000-000000000001', 'Historia', '#B45309'),
  ('00000000-0000-4000-a000-000000000001', 'Geografía', '#65A30D'),
  ('00000000-0000-4000-a000-000000000001', 'Formación Cívica y Ética', '#DB2777'),
  ('00000000-0000-4000-a000-000000000001', 'Educación Física', '#EA580C'),
  ('00000000-0000-4000-a000-000000000001', 'Artes', '#C026D3'),
  ('00000000-0000-4000-a000-000000000001', 'Tecnología', '#475569'),
  ('00000000-0000-4000-a000-000000000001', 'Tutoría y Educación Socioemocional', '#0F766E')
on conflict (school_id, name) do nothing;

insert into public.school_calendar_events (school_id, title, kind, starts_on, ends_on, blocks_appointments)
select '00000000-0000-4000-a000-000000000001', t, k::public.calendar_event_kind, s::date, e::date, true
from (values
  ('Día de la Revolución Mexicana', 'holiday', '2026-11-16', '2026-11-16'),
  ('Consejo Técnico Escolar', 'suspension', '2026-11-27', '2026-11-27'),
  ('Vacaciones de invierno', 'holiday', '2026-12-21', '2027-01-06'),
  ('Consejo Técnico Escolar', 'suspension', '2027-01-29', '2027-01-29'),
  ('Día de la Constitución', 'holiday', '2027-02-01', '2027-02-01'),
  ('Consejo Técnico Escolar', 'suspension', '2027-02-26', '2027-02-26'),
  ('Natalicio de Benito Juárez', 'holiday', '2027-03-15', '2027-03-15'),
  ('Vacaciones de primavera', 'holiday', '2027-03-22', '2027-04-02'),
  ('Consejo Técnico Escolar', 'suspension', '2027-04-30', '2027-04-30'),
  ('Día del Trabajo', 'holiday', '2027-05-01', '2027-05-01'),
  ('Batalla de Puebla', 'holiday', '2027-05-05', '2027-05-05'),
  ('Día del Maestro', 'holiday', '2027-05-15', '2027-05-15'),
  ('Consejo Técnico Escolar', 'suspension', '2027-05-28', '2027-05-28'),
  ('Consejo Técnico Escolar', 'suspension', '2027-06-25', '2027-06-25')
) as v(t, k, s, e)
where not exists (
  select 1 from public.school_calendar_events ev
  where ev.school_id = '00000000-0000-4000-a000-000000000001' and ev.title = v.t and ev.starts_on = v.s::date
);
