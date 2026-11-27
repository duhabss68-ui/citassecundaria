-- =====================================================================
-- Severo Conecta · 0007 · Tareas programadas en la base de datos (pg_cron)
-- Opcional: si pg_cron no está habilitado, la aplicación ejecuta las mismas
-- tareas desde /api/cron (Vercel Cron o cualquier programador externo).
-- =====================================================================
do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron no disponible; usa /api/cron.';
    return;
  end if;
  create extension if not exists pg_cron;

  perform cron.schedule('severo-reminders', '*/10 * * * *', 'select public.enqueue_due_reminders()');
  perform cron.schedule('severo-expire',    '*/30 * * * *', 'select public.expire_stale_requests()');
  perform cron.schedule('severo-retention', '17 3 * * 0',   'select public.apply_retention_policy()');
exception when others then
  raise notice 'No fue posible programar pg_cron: %', sqlerrm;
end
$outer$;
