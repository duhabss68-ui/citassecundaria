"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireSession } from "@/lib/auth";
import { env } from "@/lib/env";
import { fromDbError, fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";
import { dispatchSoon } from "@/lib/notifications/dispatcher";
import { emailChannel } from "@/lib/notifications/channels/email";
import { pinPassword, randomPin } from "@/lib/family-auth";

const uuid = z.string().uuid();
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Color inválido.");

async function adminCtx() {
  const { profile, userId } = await requireSession(["admin"]);
  if (profile.status !== "active") throw new Error("Cuenta no activa.");
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();
  return { supabase, userId, schoolId: profile.school_id, cycleId: (cycle?.id as string | undefined) ?? null };
}

const refresh = (p = "/admin") => revalidatePath(p, "layout");

// ── Familias ────────────────────────────────────────────────────────
/** Asigna un NIP nuevo a una familia que lo olvidó y lo muestra una sola vez. */
export async function resetFamilyPin(userId: string): Promise<ActionResult<{ pin: string; phone: string }>> {
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Datos inválidos." };
  const { schoolId } = await adminCtx();
  const admin = createAdminClient();
  const { data: p } = await admin.from("profiles").select("id, role, school_id, private:profile_private(login_phone)").eq("id", userId).maybeSingle();
  const phone = (p?.private as unknown as { login_phone: string | null } | null)?.login_phone;
  if (!p || p.role !== "guardian" || p.school_id !== schoolId || !phone) return { ok: false, error: "Esta cuenta no entra con NIP." };
  const pin = randomPin();
  const { error } = await admin.auth.admin.updateUserById(userId, { password: pinPassword(phone, pin) });
  if (error) return { ok: false, error: "No fue posible asignar el NIP." };
  await admin.rpc("access_log", { p_kind: "pin", p_key: phone, p_success: true });
  return { ok: true, data: { pin, phone } };
}

// ── Verificaciones ──────────────────────────────────────────────────
export async function reviewLink(linkId: string, approve: boolean, note?: string): Promise<ActionResult> {
  if (!uuid.safeParse(linkId).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await adminCtx();
  const { error } = await supabase.rpc("admin_review_link", { p_link: linkId, p_approve: approve, p_note: note?.slice(0, 300) || null });
  if (error) return fromDbError(error);
  after(dispatchSoon);
  refresh();
  return { ok: true, message: approve ? "Vínculo aprobado y cuenta verificada." : "Solicitud rechazada." };
}

export async function setAccountStatus(userId: string, status: "active" | "suspended" | "pending"): Promise<ActionResult> {
  if (!uuid.safeParse(userId).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await adminCtx();
  const { error } = await supabase.rpc("admin_set_account_status", { p_user: userId, p_status: status });
  if (error) return fromDbError(error);
  after(dispatchSoon);
  refresh();
  return { ok: true, message: status === "active" ? "Cuenta activada." : status === "suspended" ? "Cuenta desactivada." : "Cuenta en revisión." };
}

export async function revokeLink(linkId: string): Promise<ActionResult> {
  if (!uuid.safeParse(linkId).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("guardian_students").update({ status: "revoked" }).eq("id", linkId);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Vínculo revocado." };
}

// ── Personal (docentes y dirección) ─────────────────────────────────
export async function createStaff(_: ActionResult<{ link?: string }> | null, fd: FormData): Promise<ActionResult<{ link?: string }>> {
  const p = z.object({
    full_name: z.string().trim().min(5, "Escribe el nombre completo.").max(120),
    email: z.string().trim().toLowerCase().email("Correo inválido."),
    role: z.enum(["teacher", "admin"]),
    title: z.string().trim().max(20).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { schoolId } = await adminCtx();
  const admin = createAdminClient();

  const { data: created, error } = await admin.auth.admin.createUser({
    email: p.data.email,
    email_confirm: true,
    password: crypto.randomUUID() + "Aa1!",
    app_metadata: { role: p.data.role, school_id: schoolId },
    user_metadata: { full_name: p.data.full_name },
  });
  if (error) {
    if (error.code === "email_exists" || /already/i.test(error.message)) return { ok: false, error: "Ya existe una cuenta con ese correo.", fieldErrors: { email: "Correo ya registrado." } };
    return { ok: false, error: "No fue posible crear la cuenta." };
  }
  if (p.data.role === "teacher" && p.data.title) await admin.from("teachers").update({ title: p.data.title }).eq("id", created.user.id);

  // Enlace de activación: lo envía Supabase por correo y se muestra una vez para compartirlo si hiciera falta.
  const { data: link } = await admin.auth.admin.generateLink({
    type: "recovery", email: p.data.email, options: { redirectTo: `${env.siteUrl}/auth/confirm?next=/restablecer` },
  });
  const tokenHash = link?.properties?.hashed_token;
  const path = tokenHash ? `/auth/confirm?token_hash=${tokenHash}&type=recovery&next=/restablecer` : undefined;
  let emailed = false;
  if (path && emailChannel.isConfigured()) {
    const r = await emailChannel.send({
      to: p.data.email, subject: "Activa tu cuenta · Severo Conecta", title: `Bienvenido(a), ${p.data.full_name}`,
      body: "La dirección de la escuela creó tu cuenta en Severo Conecta. Usa el botón para definir tu contraseña. El enlace es personal y caduca en 24 horas.",
      link: path,
    });
    emailed = r.ok && !r.skipped;
  }

  refresh();
  return {
    ok: true, data: { link: path ? `${env.siteUrl}${path}` : undefined },
    message: emailed ? `Cuenta creada. Enviamos a ${p.data.email} el enlace de activación.` : "Cuenta creada. Comparte el enlace de activación con la persona.",
  };
}

// ── Estudiantes ─────────────────────────────────────────────────────
// Por decisión de la escuela no se almacena la CURP: basta el nombre, el
// grupo y (opcional) la matrícula. El acceso de las familias se controla
// con el código de vinculación + aprobación de la dirección.
const studentSchema = z.object({
  full_name: z.string().trim().min(5, "Escribe nombre y apellidos.").max(120),
  enrollment_code: z.string().trim().max(30).optional(),
  group_id: uuid,
});

export async function saveStudent(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = studentSchema.extend({ id: uuid.optional() }).safeParse({ ...Object.fromEntries(fd), id: fd.get("id") || undefined });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId, cycleId } = await adminCtx();
  if (!cycleId) return { ok: false, error: "Configura primero el ciclo escolar vigente." };
  const row = { school_id: schoolId, full_name: p.data.full_name, enrollment_code: p.data.enrollment_code || null };
  const { data: student, error } = p.data.id
    ? await supabase.from("students").update(row).eq("id", p.data.id).select("id").single()
    : await supabase.from("students").insert(row).select("id").single();
  if (error) return error.code === "23505" ? { ok: false, error: "Ya existe un estudiante con esa matrícula.", fieldErrors: { enrollment_code: "Matrícula duplicada." } } : fromDbError(error);
  const { error: e2 } = await supabase.from("student_enrollments").upsert({ student_id: student.id, cycle_id: cycleId, group_id: p.data.group_id }, { onConflict: "student_id,cycle_id" });
  if (e2) return fromDbError(e2);
  if (!p.data.id) await supabase.from("student_link_codes").insert({ student_id: student.id });
  refresh();
  return { ok: true, message: p.data.id ? "Estudiante actualizado." : "Estudiante registrado con su código de vinculación." };
}

export async function setStudentActive(id: string, active: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("students").update({ is_active: active }).eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: active ? "Estudiante reactivado." : "Estudiante dado de baja." };
}

export async function regenerateLinkCode(studentId: string): Promise<ActionResult> {
  if (!uuid.safeParse(studentId).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await adminCtx();
  await supabase.from("student_link_codes").delete().eq("student_id", studentId);
  const { error } = await supabase.from("student_link_codes").insert({ student_id: studentId });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Nuevo código generado. El anterior dejó de funcionar." };
}

const normName = (v: string) => v.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Importa estudiantes desde .xlsx/.csv con columnas: Nombre, Grado, Grupo, Matrícula.
 * Si el estudiante ya existe (misma matrícula o mismo nombre), se actualiza su grupo.
 */
export async function importStudents(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Selecciona un archivo." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "El archivo supera 5 MB." };
  const { supabase, schoolId, cycleId } = await adminCtx();
  if (!cycleId) return { ok: false, error: "Configura primero el ciclo escolar vigente." };

  const rows: string[][] = [];
  if (/\.csv$/i.test(file.name)) {
    const text = await file.text();
    for (const line of text.split(/\r?\n/).slice(1)) if (line.trim()) rows.push(line.split(/[,;\t]/).map((c) => c.replace(/^"|"$/g, "").trim()));
  } else {
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(await file.arrayBuffer()); } catch { return { ok: false, error: "No se pudo leer el archivo." }; }
    wb.worksheets[0]?.eachRow((r, n) => { if (n > 1) rows.push([1, 2, 3, 4].map((i) => String(r.getCell(i).text ?? "").trim())); });
  }
  if (!rows.length) return { ok: false, error: "El archivo no contiene estudiantes." };
  if (rows.length > 3000) return { ok: false, error: "Máximo 3000 estudiantes por archivo." };

  const [{ data: groups }, { data: existing }] = await Promise.all([
    supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycleId),
    supabase.from("students").select("id, full_name, enrollment_code").eq("school_id", schoolId),
  ]);
  const gmap = new Map((groups ?? []).map((g) => [`${(g.grade as unknown as { level: number }).level}-${g.name}`, g.id as string]));
  const byCode = new Map((existing ?? []).filter((e) => e.enrollment_code).map((e) => [String(e.enrollment_code).toUpperCase(), e.id as string]));
  const byName = new Map((existing ?? []).map((e) => [normName(e.full_name), e.id as string]));

  const errors: string[] = [];
  const valid: { id?: string; full_name: string; enrollment_code: string | null; group_id: string }[] = [];
  const seen = new Set<string>();
  rows.forEach((r, i) => {
    const [name, grade, group, matricula] = r;
    const gid = gmap.get(`${String(grade).replace(/\D/g, "")}-${String(group).toUpperCase().trim()}`);
    const key = matricula ? `m:${matricula.toUpperCase()}` : `n:${normName(name ?? "")}`;
    if (!name || name.trim().length < 5 || !gid) { errors.push(`fila ${i + 2}`); return; }
    if (seen.has(key)) return; // fila duplicada en el archivo
    seen.add(key);
    const id = (matricula && byCode.get(matricula.toUpperCase())) || byName.get(normName(name));
    valid.push({ id, full_name: name.trim(), enrollment_code: matricula || null, group_id: gid });
  });
  if (errors.length) return { ok: false, error: `Revisa nombre, grado y grupo en: ${errors.slice(0, 8).join(", ")}${errors.length > 8 ? "…" : ""}. Los grupos deben existir en el ciclo vigente.` };

  const toInsert = valid.filter((v) => !v.id);
  const toUpdate = valid.filter((v) => v.id);
  if (toInsert.length) {
    const { data: created, error } = await supabase.from("students")
      .insert(toInsert.map((v) => ({ school_id: schoolId, full_name: v.full_name, enrollment_code: v.enrollment_code })))
      .select("id");
    if (error) return error.code === "23505" ? { ok: false, error: "Hay matrículas repetidas en el archivo o ya registradas con otro nombre." } : fromDbError(error);
    created!.forEach((c, i) => { toInsert[i].id = c.id as string; });
  }
  for (const v of toUpdate) {
    await supabase.from("students").update({ full_name: v.full_name, ...(v.enrollment_code ? { enrollment_code: v.enrollment_code } : {}) }).eq("id", v.id!);
  }
  const { error: e2 } = await supabase.from("student_enrollments").upsert(
    valid.map((v) => ({ student_id: v.id!, cycle_id: cycleId, group_id: v.group_id })), { onConflict: "student_id,cycle_id" });
  if (e2) return fromDbError(e2);
  const { error: e3 } = await supabase.from("student_link_codes").upsert(
    valid.map((v) => ({ student_id: v.id! })), { onConflict: "student_id", ignoreDuplicates: true });
  if (e3) return fromDbError(e3);
  refresh();
  return { ok: true, message: `Listo: ${toInsert.length} estudiantes nuevos y ${toUpdate.length} actualizados. Descarga los códigos de vinculación desde Reportes.` };
}

// ── Catálogo ────────────────────────────────────────────────────────
export async function saveSubject(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ name: z.string().trim().min(2).max(80), color: hex }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId } = await adminCtx();
  const { error } = await supabase.from("subjects").insert({ ...p.data, school_id: schoolId });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Asignatura agregada." };
}

export async function toggleSubject(id: string, active: boolean): Promise<ActionResult> {
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("subjects").update({ is_active: active }).eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: active ? "Asignatura activada." : "Asignatura desactivada." };
}

export async function saveGroup(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ grade_id: uuid, name: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,3}$/, "Usa una letra o número (ej. A)."), shift: z.enum(["matutino", "vespertino"]) })
    .safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId, cycleId } = await adminCtx();
  if (!cycleId) return { ok: false, error: "Configura primero el ciclo escolar vigente." };
  const { error } = await supabase.from("groups").insert({ ...p.data, school_id: schoolId, cycle_id: cycleId });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Grupo creado." };
}

export async function deleteGroup(id: string): Promise<ActionResult> {
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("groups").delete().eq("id", id);
  if (error) return error.code === "23503" ? { ok: false, error: "El grupo tiene estudiantes inscritos; reasígnalos antes de eliminarlo." } : fromDbError(error);
  refresh();
  return { ok: true, message: "Grupo eliminado." };
}

export async function assignTeacher(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ teacher_id: uuid, subject_id: uuid, group_id: uuid, is_tutor: z.boolean() })
    .safeParse({ ...Object.fromEntries(fd), is_tutor: fd.get("is_tutor") === "on" });
  if (!p.success) return { ok: false, error: "Selecciona docente, asignatura y grupo." };
  const { supabase, schoolId, cycleId } = await adminCtx();
  const { error } = await supabase.from("teacher_assignments").insert({ ...p.data, school_id: schoolId, cycle_id: cycleId });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Asignación registrada." };
}

export async function removeTeacherAssignment(id: string): Promise<ActionResult> {
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("teacher_assignments").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Asignación eliminada." };
}

// ── Calendario escolar ──────────────────────────────────────────────
export async function saveCalendarEvent(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    title: z.string().trim().min(3).max(120), kind: z.enum(["holiday", "suspension", "activity"]),
    starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
    starts_at: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")), ends_at: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
    blocks_appointments: z.boolean(), description: z.string().trim().max(500).optional(),
  }).safeParse({ ...Object.fromEntries(fd), blocks_appointments: fd.get("blocks_appointments") === "on" });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const d = p.data;
  const ends = d.ends_on || d.starts_on;
  if (ends < d.starts_on) return { ok: false, error: "La fecha final no puede ser anterior.", fieldErrors: { ends_on: "Fecha inválida." } };
  if ((d.starts_at && !d.ends_at) || (!d.starts_at && d.ends_at) || (d.starts_at && d.ends_at && d.ends_at <= d.starts_at))
    return { ok: false, error: "Indica un rango de horas válido o déjalo vacío para todo el día.", fieldErrors: { ends_at: "Rango inválido." } };
  const { supabase, schoolId, userId } = await adminCtx();
  const { error } = await supabase.from("school_calendar_events").insert({
    school_id: schoolId, title: d.title, kind: d.kind, starts_on: d.starts_on, ends_on: ends,
    starts_at: d.starts_at || null, ends_at: d.ends_at || null, blocks_appointments: d.blocks_appointments,
    description: d.description || null, created_by: userId,
  });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Evento registrado. Las fechas inhábiles dejan de ofrecerse de inmediato." };
}

export async function deleteCalendarEvent(id: string): Promise<ActionResult> {
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("school_calendar_events").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Evento eliminado." };
}

// ── Avisos ──────────────────────────────────────────────────────────
export async function saveAnnouncement(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    title: z.string().trim().min(3, "Título muy corto.").max(120), body: z.string().trim().min(3, "Escribe el aviso.").max(4000),
    audience: z.enum(["all", "guardians", "teachers"]), pinned: z.boolean(), expires_at: z.string().optional(),
  }).safeParse({ ...Object.fromEntries(fd), pinned: fd.get("pinned") === "on" });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId, userId } = await adminCtx();
  const { error } = await supabase.from("announcements").insert({
    school_id: schoolId, author_id: userId, title: p.data.title, body: p.data.body, audience: p.data.audience,
    pinned: p.data.pinned, expires_at: p.data.expires_at ? new Date(`${p.data.expires_at}T23:59:00-06:00`).toISOString() : null,
  });
  if (error) return fromDbError(error);
  after(dispatchSoon);
  refresh("/");
  return { ok: true, message: "Aviso publicado y notificado." };
}

export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  const { supabase } = await adminCtx();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh("/");
  return { ok: true, message: "Aviso eliminado." };
}

// ── Configuración ───────────────────────────────────────────────────
export async function saveSchool(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    name: z.string().trim().min(3).max(160), short_name: z.string().trim().min(2).max(40),
    cct: z.string().trim().max(20).optional(), address: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).optional(), email: z.string().trim().email().or(z.literal("")).optional(),
    primary_color: hex, accent_color: hex,
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId } = await adminCtx();
  const d = p.data;
  const { error } = await supabase.from("schools").update({
    ...d, cct: d.cct || null, address: d.address || null, phone: d.phone || null, email: d.email || null,
  }).eq("id", schoolId);
  if (error) return fromDbError(error);
  revalidatePath("/", "layout");
  return { ok: true, message: "Datos institucionales guardados." };
}

export async function uploadLogo(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const file = fd.get("logo");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Selecciona una imagen." };
  if (file.size > 1024 * 1024) return { ok: false, error: "El logotipo debe pesar menos de 1 MB." };
  const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" } as Record<string, string>)[file.type];
  if (!ext) return { ok: false, error: "Formatos: PNG, JPG, WEBP o SVG." };
  const { supabase, schoolId } = await adminCtx();
  const path = `${schoolId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("branding").upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: "No fue posible subir el logotipo." };
  const { data: prev } = await supabase.from("schools").select("logo_path").eq("id", schoolId).single();
  await supabase.from("schools").update({ logo_path: path }).eq("id", schoolId);
  if (prev?.logo_path) await supabase.storage.from("branding").remove([prev.logo_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Logotipo actualizado." };
}

export async function savePolicies(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
  const p = z.object({
    min_notice_hours: int(0, 168), max_advance_days: int(1, 120), max_pending_per_guardian: int(1, 20),
    max_requests_per_day: int(1, 50), reminder_hours_before: int(1, 96), retention_months: int(6, 120),
    default_location: z.string().trim().min(3).max(120), attention_guidelines: z.string().trim().max(1000),
    privacy_officer_contact: z.string().trim().max(200).optional(),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los valores.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId } = await adminCtx();
  const { error } = await supabase.from("school_policies").update({ ...p.data, privacy_officer_contact: p.data.privacy_officer_contact || null }).eq("school_id", schoolId);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Políticas de atención actualizadas." };
}

export async function saveCycle(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    name: z.string().regex(/^\d{4}-\d{4}$/, "Formato: 2027-2028"),
    starts_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ends_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }).refine((d) => d.ends_on > d.starts_on, { message: "La fecha de fin debe ser posterior.", path: ["ends_on"] }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, schoolId } = await adminCtx();
  const { error } = await supabase.from("school_cycles").insert({ ...p.data, school_id: schoolId, is_current: false });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Ciclo escolar creado. Actívalo cuando inicie." };
}

/**
 * Activa un ciclo escolar. Opcionalmente copia la estructura del ciclo
 * anterior (grupos, asignaciones y jornadas) para no capturarla de nuevo.
 */
export async function activateCycle(cycleId: string, copyStructure: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(cycleId).success) return { ok: false, error: "Datos inválidos." };
  const { supabase, schoolId, cycleId: previous } = await adminCtx();
  if (previous === cycleId) return { ok: true, message: "El ciclo ya está vigente." };
  const { error: e1 } = await supabase.from("school_cycles").update({ is_current: false }).eq("school_id", schoolId).eq("is_current", true);
  if (e1) return fromDbError(e1);
  const { error: e2 } = await supabase.from("school_cycles").update({ is_current: true }).eq("id", cycleId);
  if (e2) return fromDbError(e2);

  if (copyStructure && previous) {
    const { data: groups } = await supabase.from("groups").select("*").eq("cycle_id", previous);
    const map = new Map<string, string>();
    for (const g of groups ?? []) {
      const { data: ng } = await supabase.from("groups").upsert(
        { school_id: schoolId, cycle_id: cycleId, grade_id: g.grade_id, name: g.name, shift: g.shift },
        { onConflict: "cycle_id,grade_id,name,shift" }).select("id").single();
      if (ng) map.set(g.id, ng.id);
    }
    const { data: assigns } = await supabase.from("teacher_assignments").select("*").eq("cycle_id", previous);
    if (assigns?.length) await supabase.from("teacher_assignments").upsert(
      assigns.filter((a) => map.has(a.group_id)).map((a) => ({ school_id: schoolId, cycle_id: cycleId, teacher_id: a.teacher_id, subject_id: a.subject_id, group_id: map.get(a.group_id), is_tutor: a.is_tutor })),
      { onConflict: "teacher_id,subject_id,group_id", ignoreDuplicates: true });
    const { data: wds } = await supabase.from("teacher_workdays").select("*").eq("cycle_id", previous);
    if (wds?.length) await supabase.from("teacher_workdays").upsert(
      wds.map((w) => ({ school_id: schoolId, cycle_id: cycleId, teacher_id: w.teacher_id, weekday: w.weekday, starts_at: w.starts_at, ends_at: w.ends_at })),
      { onConflict: "teacher_id,cycle_id,weekday", ignoreDuplicates: true });
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Ciclo escolar activado." };
}

export async function adminCancelAppointment(id: string, reason: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || reason.trim().length < 3) return { ok: false, error: "Indica el motivo." };
  const { supabase } = await adminCtx();
  const { error } = await supabase.rpc("cancel_appointment", { p_appointment: id, p_reason: reason.slice(0, 300) });
  if (error) return fromDbError(error);
  after(dispatchSoon);
  refresh();
  return { ok: true, message: "Cita cancelada y notificada." };
}
