-- =====================================================================
-- Severo Conecta · 0006 · Almacenamiento de archivos (Supabase Storage)
--   branding   (público)  : <school_id>/logo.*           — escribe la dirección
--   avatars    (público)  : <user_id>/avatar.*            — escribe el propio usuario
--   schedules  (privado)  : <teacher_id>/horario.pdf|img  — docente y dirección
-- =====================================================================
do $outer$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then
    raise notice 'Esquema storage no disponible; se omite la configuración de buckets.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('branding', 'branding', true, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
    ('avatars', 'avatars', true, 1048576, array['image/png', 'image/jpeg', 'image/webp']),
    ('schedules', 'schedules', false, 5242880, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
  on conflict (id) do nothing;

  execute $p$
    create policy branding_admin_write on storage.objects for all to authenticated
      using (bucket_id = 'branding' and app.is_admin()
             and (storage.foldername(name))[1] = app.school_id()::text)
      with check (bucket_id = 'branding' and app.is_admin()
                  and (storage.foldername(name))[1] = app.school_id()::text)
  $p$;

  execute $p$
    create policy avatars_owner_write on storage.objects for all to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;

  execute $p$
    create policy schedules_owner on storage.objects for all to authenticated
      using (bucket_id = 'schedules' and app.is_teacher()
             and (storage.foldername(name))[1] = auth.uid()::text)
      with check (bucket_id = 'schedules' and app.is_teacher()
                  and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;

  execute $p$
    create policy schedules_admin_read on storage.objects for select to authenticated
      using (bucket_id = 'schedules' and app.is_admin()
             and exists (select 1 from public.teachers t
                         where t.id::text = (storage.foldername(name))[1]
                           and t.school_id = app.school_id()))
  $p$;
end
$outer$;
