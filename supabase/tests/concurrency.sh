#!/usr/bin/env bash
# Prueba de concurrencia: dos familias intentan reservar exactamente el mismo
# espacio al mismo tiempo. Debe existir una sola cita al final.
set -uo pipefail
DB="${TEST_DB:-severo_test}"
psql -q -X -d "$DB" -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
update public.profiles set status = 'active' where id = '20000000-0000-4000-a000-000000000001';
delete from public.appointments;
delete from public.teacher_blackouts;
insert into public.office_hours (school_id, cycle_id, teacher_id, weekday, starts_at, ends_at)
values ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-a000-0000000000c1',
        '20000000-0000-4000-a000-000000000001', 4, '09:00', '10:00');
SQL
book() {
  psql -q -X -At -d "$DB" <<SQL 2>&1
select set_config('request.jwt.claim.sub', '$1', false);
set role authenticated;
select pg_sleep(0.3);
select folio from public.request_appointment('$2', '20000000-0000-4000-a000-000000000001',
  ((select (date_trunc('week', current_date + 7))::date + 3) + time '09:00') at time zone 'America/Mexico_City',
  'academic', 'concurrencia');
SQL
}
book 30000000-0000-4000-a000-000000000001 50000000-0000-4000-a000-000000000001 > /tmp/c1.out &
book 30000000-0000-4000-a000-000000000002 50000000-0000-4000-a000-000000000002 > /tmp/c2.out &
wait
n=$(psql -X -At -d "$DB" -c "select count(*) from public.appointments where status = 'pending'")
if [ "$n" != "1" ]; then echo "FALLÓ: se crearon $n citas en el mismo espacio"; cat /tmp/c1.out /tmp/c2.out; exit 1; fi
grep -q "acaba de ser reservado" /tmp/c1.out /tmp/c2.out || { echo "FALLÓ: el perdedor no recibió el mensaje esperado"; cat /tmp/c1.out /tmp/c2.out; exit 1; }
echo "  ✓ concurrencia: una sola reservación para solicitudes simultáneas"
