-- =====================================================================
-- Severo Conecta · 0005 · Seguridad a nivel de fila (RLS) y privilegios
-- =====================================================================
-- Principio: mínimo privilegio. Los usuarios anónimos no leen ninguna
-- tabla. Las citas no se escriben directamente: sólo mediante RPC.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Privilegios base
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema app from public, anon, authenticated;

-- Funciones auxiliares usadas dentro de políticas (se ejecutan como el usuario)
grant execute on function
  app.uid(), app.current_profile(), app.school_id(), app.role(), app.is_admin(),
  app.is_teacher(), app.current_cycle_id(uuid), app.is_guardian_of(uuid),
  app.teacher_teaches(uuid, uuid), app.day_range(time, time)
to authenticated;

-- RPC disponibles para usuarios autenticados
grant execute on function
  public.get_available_slots(uuid, uuid, date, date, uuid),
  public.request_appointment(uuid, uuid, timestamptz, public.reason_category, text),
  public.invite_guardian(uuid, uuid, timestamptz, public.reason_category, text, text),
  public.respond_appointment(uuid, boolean, text),
  public.reschedule_appointment(uuid, timestamptz, text),
  public.cancel_appointment(uuid, text),
  public.mark_attendance(uuid, boolean),
  public.request_student_link(text, text, text),
  public.admin_review_link(uuid, boolean, text),
  public.admin_set_account_status(uuid, public.account_status),
  public.student_guardians(uuid),
  public.my_children_teachers(),
  public.admin_stats(date, date, uuid, uuid),
  public.admin_students_without_meetings(uuid)
to authenticated;

-- Tareas programadas: sólo el backend
grant execute on function
  public.enqueue_due_reminders(), public.expire_stale_requests(), public.apply_retention_policy()
to service_role;

-- Datos institucionales públicos mínimos (pantalla de acceso, PWA)
create or replace function public.public_school_branding(p_slug text default null)
returns table (id uuid, slug text, name text, short_name text, logo_path text,
               primary_color text, accent_color text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.slug, s.name, s.short_name, s.logo_path, s.primary_color, s.accent_color
  from public.schools s
  where p_slug is null or s.slug = p_slug
  order by s.created_at
  limit 1
$$;
grant execute on function public.public_school_branding(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Activar RLS en todas las tablas
-- ---------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Institución y catálogo
-- ---------------------------------------------------------------------
grant select, update on public.schools to authenticated;
create policy schools_select on public.schools for select to authenticated
  using (id = app.school_id());
create policy schools_update on public.schools for update to authenticated
  using (app.is_admin() and id = app.school_id())
  with check (app.is_admin() and id = app.school_id());

grant select, update on public.school_policies to authenticated;
create policy policies_select on public.school_policies for select to authenticated
  using (school_id = app.school_id());
create policy policies_update on public.school_policies for update to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());

do $$
declare t text;
begin
  foreach t in array array['school_cycles', 'subjects', 'grades', 'groups', 'school_calendar_events'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy %I on public.%I for select to authenticated
                     using (school_id = app.school_id())$p$, t || '_select', t);
    execute format($p$create policy %I on public.%I for all to authenticated
                     using (app.is_admin() and school_id = app.school_id())
                     with check (app.is_admin() and school_id = app.school_id())$p$, t || '_admin', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (full_name, avatar_path, privacy_accepted_at) on public.profiles to authenticated;
grant update (status) on public.profiles to authenticated;  -- sólo admin, ver trigger protect

create policy profiles_self on public.profiles for select to authenticated
  using (id = auth.uid());
create policy profiles_admin on public.profiles for select to authenticated
  using (app.is_admin() and school_id = app.school_id());
-- Personal docente/directivo visible dentro de la institución (directorio)
create policy profiles_staff_directory on public.profiles for select to authenticated
  using (school_id = app.school_id() and role in ('teacher', 'admin') and status = 'active');
-- El docente ve a las familias con quienes tiene citas o de sus estudiantes
create or replace function app.teacher_sees_guardian(p_guardian uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_teacher() and (
    exists (select 1 from public.appointments a
            where a.guardian_id = p_guardian and a.teacher_id = auth.uid())
    or exists (select 1 from public.guardian_students gs
               where gs.guardian_id = p_guardian and gs.status = 'approved'
                 and app.teacher_teaches(auth.uid(), gs.student_id))
  )
$$;
grant execute on function app.teacher_sees_guardian(uuid) to authenticated;

create policy profiles_teacher_families on public.profiles for select to authenticated
  using (role = 'guardian' and app.teacher_sees_guardian(id));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());

grant select on public.profile_private to authenticated;
grant update (phone, notify_email, notify_whatsapp) on public.profile_private to authenticated;
create policy private_self on public.profile_private for select to authenticated
  using (id = auth.uid());
create policy private_admin on public.profile_private for select to authenticated
  using (app.is_admin() and exists (select 1 from public.profiles p
                                    where p.id = profile_private.id and p.school_id = app.school_id()));
create policy private_teacher on public.profile_private for select to authenticated
  using (app.is_teacher() and exists (
    select 1 from public.appointments a
    where a.guardian_id = profile_private.id and a.teacher_id = auth.uid()
      and a.status in ('pending', 'confirmed', 'rescheduled', 'attended', 'no_show')));
create policy private_update_self on public.profile_private for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------
-- Docentes
-- ---------------------------------------------------------------------
grant select on public.teachers to authenticated;
grant update (title, bio, default_location, slot_minutes, accepts_requests, schedule_file_path)
  on public.teachers to authenticated;
create policy teachers_select on public.teachers for select to authenticated
  using (school_id = app.school_id());
create policy teachers_update_self on public.teachers for update to authenticated
  using (id = auth.uid() and app.is_teacher()) with check (id = auth.uid());
create policy teachers_update_admin on public.teachers for update to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());

grant select, insert, update, delete on public.teacher_assignments to authenticated;
create policy assignments_select on public.teacher_assignments for select to authenticated
  using (school_id = app.school_id() and (app.is_admin() or teacher_id = auth.uid()));
create policy assignments_teacher on public.teacher_assignments for all to authenticated
  using (teacher_id = auth.uid() and app.is_teacher())
  with check (teacher_id = auth.uid() and app.is_teacher()
              and school_id = app.school_id() and cycle_id = app.current_cycle_id());
create policy assignments_admin on public.teacher_assignments for all to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());

-- Horario laboral: privado (docente propietario y dirección). Las familias
-- NUNCA leen estas tablas; sólo reciben espacios vía get_available_slots.
do $$
declare t text;
begin
  foreach t in array array['teacher_workdays', 'teacher_schedule_blocks', 'office_hours', 'teacher_blackouts'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy %I on public.%I for all to authenticated
                     using (teacher_id = auth.uid() and app.is_teacher())
                     with check (teacher_id = auth.uid() and app.is_teacher()
                                 and school_id = app.school_id())$p$, t || '_owner', t);
    execute format($p$create policy %I on public.%I for all to authenticated
                     using (app.is_admin() and school_id = app.school_id())
                     with check (app.is_admin() and school_id = app.school_id())$p$, t || '_admin', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Estudiantes y vínculos
-- ---------------------------------------------------------------------
grant select, insert, update, delete on public.students to authenticated;
create policy students_admin on public.students for all to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());
create policy students_guardian on public.students for select to authenticated
  using (app.is_guardian_of(id));
create policy students_teacher on public.students for select to authenticated
  using (app.is_teacher() and app.teacher_teaches(auth.uid(), id));

grant select, insert, update, delete on public.student_enrollments to authenticated;
create policy enrollments_admin on public.student_enrollments for all to authenticated
  using (app.is_admin() and exists (select 1 from public.students s
                                    where s.id = student_id and s.school_id = app.school_id()))
  with check (app.is_admin() and exists (select 1 from public.students s
                                         where s.id = student_id and s.school_id = app.school_id()));
create policy enrollments_guardian on public.student_enrollments for select to authenticated
  using (app.is_guardian_of(student_id));
create policy enrollments_teacher on public.student_enrollments for select to authenticated
  using (app.is_teacher() and exists (select 1 from public.teacher_assignments ta
                                      where ta.group_id = student_enrollments.group_id
                                        and ta.teacher_id = auth.uid()));

grant select, insert, update, delete on public.student_link_codes to authenticated;
create policy link_codes_admin on public.student_link_codes for all to authenticated
  using (app.is_admin() and exists (select 1 from public.students s
                                    where s.id = student_id and s.school_id = app.school_id()))
  with check (app.is_admin() and exists (select 1 from public.students s
                                         where s.id = student_id and s.school_id = app.school_id()));

grant select, delete on public.guardian_students to authenticated;
grant update (status, review_note) on public.guardian_students to authenticated;
create policy links_guardian on public.guardian_students for select to authenticated
  using (guardian_id = auth.uid());
create policy links_admin on public.guardian_students for all to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());
-- La familia puede retirar una solicitud propia que siga pendiente
create policy links_guardian_withdraw on public.guardian_students for delete to authenticated
  using (guardian_id = auth.uid() and status = 'pending');

-- link_attempts: sin acceso desde la API

-- ---------------------------------------------------------------------
-- Citas (lectura) — escritura exclusivamente vía RPC
-- ---------------------------------------------------------------------
grant select on public.appointments to authenticated;
create policy appointments_guardian on public.appointments for select to authenticated
  using (guardian_id = auth.uid());
create policy appointments_teacher on public.appointments for select to authenticated
  using (teacher_id = auth.uid());
create policy appointments_admin on public.appointments for select to authenticated
  using (app.is_admin() and school_id = app.school_id());

grant select on public.appointment_events to authenticated;
create policy events_visible on public.appointment_events for select to authenticated
  using (exists (select 1 from public.appointments a where a.id = appointment_id));

grant select, insert, update, delete on public.appointment_notes to authenticated;
create policy notes_teacher on public.appointment_notes for all to authenticated
  using (author_id = auth.uid())
  with check (
    author_id = auth.uid() and app.is_teacher()
    and exists (select 1 from public.appointments a
                where a.id = appointment_id and a.teacher_id = auth.uid())
  );
create policy notes_guardian on public.appointment_notes for select to authenticated
  using (shared_with_guardian and kind <> 'private'
         and exists (select 1 from public.appointments a
                     where a.id = appointment_id and a.guardian_id = auth.uid()));
create policy notes_admin on public.appointment_notes for select to authenticated
  using (kind <> 'private' and app.is_admin()
         and exists (select 1 from public.appointments a
                     where a.id = appointment_id and a.school_id = app.school_id()));

-- ---------------------------------------------------------------------
-- Notificaciones, avisos y bitácora
-- ---------------------------------------------------------------------
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_own on public.notifications for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.announcements to authenticated;
create policy announcements_read on public.announcements for select to authenticated
  using (
    school_id = app.school_id()
    and (app.is_admin() or (
      published_at <= now()
      and (expires_at is null or expires_at > now())
      and (audience = 'all'
           or (audience = 'guardians' and app.role() = 'guardian')
           or (audience = 'teachers' and app.role() = 'teacher'))
    ))
  );
create policy announcements_admin on public.announcements for all to authenticated
  using (app.is_admin() and school_id = app.school_id())
  with check (app.is_admin() and school_id = app.school_id());

grant select on public.audit_log to authenticated;
create policy audit_admin on public.audit_log for select to authenticated
  using (app.is_admin() and school_id = app.school_id());

-- Service role: acceso completo (omite RLS por definición en Supabase)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------
-- Tiempo real: agenda del docente y centro de notificaciones
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.appointments, public.notifications;
  end if;
end $$;
