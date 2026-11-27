#!/usr/bin/env bash
# Ejecuta las migraciones y la batería de pruebas SQL sobre un PostgreSQL
# local desechable. Uso: PGHOST=... PGPORT=... PGUSER=postgres bash scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${TEST_DB:-severo_test}"
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run() { psql -v ON_ERROR_STOP=1 -q -X -d "$DB" -f "$1"; }
# Los roles son globales al clúster: se crean sólo si no existen
psql -q -d postgres -c "do \$\$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  end if; end \$\$;"
sed '/^create role/d' supabase/tests/supabase_stub.sql | psql -v ON_ERROR_STOP=1 -q -X -d "$DB"
for f in supabase/migrations/*.sql; do echo "→ $f"; run "$f"; done
run supabase/seed.sql
for f in supabase/tests/*.test.sql; do echo "▶ $f"; run "$f"; done
bash supabase/tests/concurrency.sh
echo "✔ Pruebas de base de datos superadas"
