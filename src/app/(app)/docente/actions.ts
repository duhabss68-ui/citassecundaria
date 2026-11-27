"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth";
import { fromDbError, fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";
import { schoolDateTimeToIso } from "@/lib/datetime";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida (HH:MM).");
const weekday = z.coerce.number().int().min(1).max(6);
const uuid = z.string().uuid();

async function ctx() {
  const { profile, userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).single();
  if (!cycle) throw new Error("No hay un ciclo escolar vigente configurado.");
  return { supabase, userId, schoolId: profile.school_id, cycleId: cycle.id as string };
}

const refresh = () => revalidatePath("/docente", "layout");

// ── Jornada laboral ─────────────────────────────────────────────────
export async function saveWorkdays(days: { weekday: number; starts_at: string; ends_at: string; enabled: boolean }[]): Promise<ActionResult> {
  const parsed = z.array(z.object({ weekday, starts_at: time, ends_at: time, enabled: z.boolean() })
    .refine((d) => !d.enabled || d.ends_at > d.starts_at, "La salida debe ser posterior a la entrada.")).max(6).safeParse(days);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  const { supabase, userId, schoolId, cycleId } = await ctx();

  const enabled = parsed.data.filter((d) => d.enabled);
  const disabled = parsed.data.filter((d) => !d.enabled).map((d) => d.weekday);
  if (disabled.length) {
    const { error } = await supabase.from("teacher_workdays").delete().eq("teacher_id", userId).eq("cycle_id", cycleId).in("weekday", disabled);
    if (error) return fromDbError(error);
  }
  if (enabled.length) {
    const { error } = await supabase.from("teacher_workdays").upsert(
      enabled.map((d) => ({ school_id: schoolId, cycle_id: cycleId, teacher_id: userId, weekday: d.weekday, starts_at: d.starts_at, ends_at: d.ends_at })),
      { onConflict: "teacher_id,cycle_id,weekday" });
    if (error) return fromDbError(error);
  }
  refresh();
  return { ok: true, message: "Jornada laboral guardada." };
}

// ── Bloques (clase / administrativa) ────────────────────────────────
const blockSchema = z.object({
  id: uuid.optional(), weekday, starts_at: time, ends_at: time, kind: z.enum(["class", "admin"]),
  group_id: uuid.nullable().optional(), subject_id: uuid.nullable().optional(), label: z.string().trim().max(80).optional(),
}).refine((b) => b.ends_at > b.starts_at, { message: "La hora final debe ser posterior a la inicial.", path: ["ends_at"] });

export async function saveBlock(input: z.input<typeof blockSchema>): Promise<ActionResult> {
  const p = blockSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos inválidos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, userId, schoolId, cycleId } = await ctx();
  const row = {
    school_id: schoolId, cycle_id: cycleId, teacher_id: userId, weekday: p.data.weekday, starts_at: p.data.starts_at, ends_at: p.data.ends_at,
    kind: p.data.kind, group_id: p.data.kind === "class" ? p.data.group_id ?? null : null,
    subject_id: p.data.kind === "class" ? p.data.subject_id ?? null : null, label: p.data.label || null,
  };
  const { error } = p.data.id
    ? await supabase.from("teacher_schedule_blocks").update(row).eq("id", p.data.id)
    : await supabase.from("teacher_schedule_blocks").insert(row);
  if (error) return error.code === "23P01" ? { ok: false, error: "Ese horario se empalma con otro bloque registrado." } : fromDbError(error);
  refresh();
  return { ok: true, message: "Horario actualizado." };
}

export async function deleteBlock(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await ctx();
  const { error } = await supabase.from("teacher_schedule_blocks").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Bloque eliminado." };
}

// ── Horarios de atención (autorización expresa) ────────────────────
export async function addOfficeHour(input: { weekday: number; starts_at: string; ends_at: string; location?: string }): Promise<ActionResult> {
  const p = z.object({ weekday, starts_at: time, ends_at: time, location: z.string().trim().max(120).optional() })
    .refine((o) => o.ends_at > o.starts_at, "La hora final debe ser posterior a la inicial.").safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos inválidos." };
  const { supabase, userId, schoolId, cycleId } = await ctx();
  const { error } = await supabase.from("office_hours").insert({
    school_id: schoolId, cycle_id: cycleId, teacher_id: userId, weekday: p.data.weekday,
    starts_at: p.data.starts_at, ends_at: p.data.ends_at, location: p.data.location || null,
  });
  if (error) return error.code === "23P01" ? { ok: false, error: "Ya tienes un horario de atención que se empalma." } : fromDbError(error);
  refresh();
  return { ok: true, message: "Horario de atención habilitado. Las familias ya pueden solicitar citas en él." };
}

export async function setOfficeHourActive(id: string, active: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await ctx();
  const { error } = await supabase.from("office_hours").update({ is_active: active }).eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: active ? "Horario habilitado." : "Horario pausado." };
}

export async function deleteOfficeHour(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await ctx();
  const { error } = await supabase.from("office_hours").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Horario de atención eliminado. Las citas ya agendadas se conservan." };
}

// ── Preferencias de atención ────────────────────────────────────────
export async function saveTeacherSettings(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    slot_minutes: z.coerce.number().refine((v) => [10, 15, 20, 30].includes(v), "Duración inválida."),
    accepts_requests: z.boolean(),
    default_location: z.string().trim().max(120).optional(),
    title: z.string().trim().min(2).max(20),
    bio: z.string().trim().max(400).optional(),
  }).safeParse({
    slot_minutes: fd.get("slot_minutes"), accepts_requests: fd.get("accepts_requests") === "on",
    default_location: fd.get("default_location") ?? undefined, title: fd.get("title"), bio: fd.get("bio") ?? undefined,
  });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, userId } = await ctx();
  const { error } = await supabase.from("teachers").update({
    ...p.data, default_location: p.data.default_location || null, bio: p.data.bio || null,
  }).eq("id", userId);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Preferencias guardadas." };
}

// ── Bloqueos temporales ─────────────────────────────────────────────
export async function addBlackout(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida."), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida."),
    allDay: z.boolean(), start: time.optional(), end: time.optional(), reason: z.string().trim().max(160).optional(),
  }).refine((d) => d.to >= d.from, { message: "La fecha final no puede ser anterior.", path: ["to"] })
    .refine((d) => d.allDay || (d.start && d.end && d.end > d.start), { message: "Indica un rango de horas válido.", path: ["end"] })
    .safeParse({
      from: fd.get("from"), to: fd.get("to") || fd.get("from"), allDay: fd.get("allDay") === "on",
      start: fd.get("start") || undefined, end: fd.get("end") || undefined, reason: fd.get("reason") || undefined,
    });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, userId, schoolId } = await ctx();

  const startsAt = schoolDateTimeToIso(p.data.from, p.data.allDay ? "00:00" : p.data.start!);
  const endsAt = p.data.allDay
    ? schoolDateTimeToIso(p.data.to, "23:59")
    : schoolDateTimeToIso(p.data.to, p.data.end!);

  // Aviso: citas activas dentro del bloqueo (no se cancelan automáticamente)
  const { count } = await supabase.from("appointments").select("id", { count: "exact", head: true })
    .eq("teacher_id", userId).in("status", ["pending", "confirmed", "rescheduled"])
    .lt("starts_at", endsAt).gt("ends_at", startsAt);

  const { error } = await supabase.from("teacher_blackouts").insert({
    school_id: schoolId, teacher_id: userId, starts_at: startsAt, ends_at: endsAt, reason: p.data.reason || null,
  });
  if (error) return fromDbError(error);
  refresh();
  return {
    ok: true,
    message: count ? `Bloqueo registrado. Tienes ${count} cita(s) activa(s) en ese periodo: reprográmalas o cancélalas.` : "Bloqueo registrado.",
  };
}

export async function deleteBlackout(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await ctx();
  const { error } = await supabase.from("teacher_blackouts").delete().eq("id", id);
  if (error) return fromDbError(error);
  refresh();
  return { ok: true, message: "Bloqueo eliminado." };
}

// ── Importación de horario desde Excel ──────────────────────────────
const DAY_MAP: Record<string, number> = { lunes: 1, martes: 2, miercoles: 3, "miércoles": 3, jueves: 4, viernes: 5, sabado: 6, "sábado": 6 };
const KIND_MAP: Record<string, "class" | "admin" | "workday"> = {
  clase: "class", "frente a grupo": "class", grupo: "class", administrativa: "admin", admin: "admin",
  "hora administrativa": "admin", jornada: "workday", entrada: "workday",
};

function cellTime(v: ExcelJS.CellValue): string | null {
  if (v instanceof Date) return `${String(v.getUTCHours()).padStart(2, "0")}:${String(v.getUTCMinutes()).padStart(2, "0")}`;
  if (typeof v === "number") { const m = Math.round(v * 24 * 60); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
  const s = String(v ?? "").trim().replace(".", ":");
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

export async function importScheduleFromExcel(_: ActionResult<{ imported: number }> | null, fd: FormData): Promise<ActionResult<{ imported: number }>> {
  const file = fd.get("file");
  const replace = fd.get("replace") === "on";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecciona el archivo de Excel." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "El archivo supera 2 MB." };
  if (!/\.xlsx$/i.test(file.name)) return { ok: false, error: "Usa la plantilla en formato .xlsx." };

  const { supabase, userId, schoolId, cycleId } = await ctx();
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await file.arrayBuffer()); } catch { return { ok: false, error: "No se pudo leer el archivo. ¿Es la plantilla oficial?" }; }
  const ws = wb.getWorksheet("Horario") ?? wb.worksheets[0];
  if (!ws) return { ok: false, error: "El archivo no tiene hojas." };

  const [{ data: groups }, { data: subjects }] = await Promise.all([
    supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycleId),
    supabase.from("subjects").select("id, name"),
  ]);
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  const groupByLabel = new Map((groups ?? []).map((g) => {
    const grade = g.grade as unknown as { level: number } | null;
    return [norm(`${grade?.level ?? ""}${g.name}`), g.id as string];
  }));
  const subjectByName = new Map((subjects ?? []).map((s) => [norm(s.name), s.id as string]));

  const errors: string[] = [];
  const blocks: Record<string, unknown>[] = [];
  const workdays = new Map<number, { starts_at: string; ends_at: string }>();
  const explicit = new Set<number>();

  ws.eachRow((row, n) => {
    if (n === 1) return; // encabezados
    const day = DAY_MAP[norm(String(row.getCell(1).value ?? ""))];
    const start = cellTime(row.getCell(2).value);
    const end = cellTime(row.getCell(3).value);
    const kind = KIND_MAP[norm(String(row.getCell(4).value ?? ""))];
    if (!row.getCell(1).value && !row.getCell(2).value) return;
    if (!day || !start || !end || !kind || end <= start) { errors.push(`Fila ${n}: datos incompletos o inválidos.`); return; }
    if (kind === "workday") { workdays.set(day, { starts_at: start, ends_at: end }); explicit.add(day); return; }
    const groupLabel = norm(String(row.getCell(5).value ?? "").replace(/[°º\s]/g, ""));
    const subjectName = norm(String(row.getCell(6).value ?? ""));
    blocks.push({
      school_id: schoolId, cycle_id: cycleId, teacher_id: userId, weekday: day, starts_at: start, ends_at: end, kind,
      group_id: kind === "class" ? groupByLabel.get(groupLabel) ?? null : null,
      subject_id: kind === "class" ? subjectByName.get(subjectName) ?? null : null,
      label: String(row.getCell(7).value ?? "").slice(0, 80) || null,
    });
  });

  if (errors.length) return { ok: false, error: `Corrige el archivo: ${errors.slice(0, 5).join(" ")}${errors.length > 5 ? " …" : ""}` };
  if (!blocks.length && !workdays.size) return { ok: false, error: "El archivo no contiene filas." };

  // Si no se indicó la jornada, se infiere de la primera entrada y última salida por día.
  for (const b of blocks as { weekday: number; starts_at: string; ends_at: string }[]) {
    if (explicit.has(b.weekday)) continue;
    const w = workdays.get(b.weekday);
    if (!w) workdays.set(b.weekday, { starts_at: b.starts_at, ends_at: b.ends_at });
    else workdays.set(b.weekday, {
      starts_at: b.starts_at < w.starts_at ? b.starts_at : w.starts_at, ends_at: b.ends_at > w.ends_at ? b.ends_at : w.ends_at,
    });
  }

  if (replace) {
    const { error } = await supabase.from("teacher_schedule_blocks").delete().eq("teacher_id", userId).eq("cycle_id", cycleId);
    if (error) return fromDbError(error);
  }
  const { error: wErr } = await supabase.from("teacher_workdays").upsert(
    [...workdays].map(([weekday, w]) => ({ school_id: schoolId, cycle_id: cycleId, teacher_id: userId, weekday, ...w })),
    { onConflict: "teacher_id,cycle_id,weekday" });
  if (wErr) return fromDbError(wErr);
  if (blocks.length) {
    const { error } = await supabase.from("teacher_schedule_blocks").insert(blocks);
    if (error) return error.code === "23P01"
      ? { ok: false, error: "Hay bloques empalmados en el archivo o con tu horario actual. Activa «Reemplazar mi horario» o corrige el archivo." }
      : fromDbError(error);
  }
  refresh();
  const unmatched = (blocks as { kind: string; group_id: unknown }[]).filter((b) => b.kind === "class" && !b.group_id).length;
  return { ok: true, data: { imported: blocks.length },
    message: `Se importaron ${blocks.length} bloques.${unmatched ? ` ${unmatched} clase(s) sin grupo reconocido: revísalas.` : ""} Ahora habilita tus horarios de atención.` };
}

// ── Horario original (PDF/imagen) ───────────────────────────────────
export async function uploadScheduleFile(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecciona un archivo." };
  if (file.size > 5 * 1024 * 1024) return { ok: false, error: "El archivo supera 5 MB." };
  const allowed = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as Record<string, string>;
  const ext = allowed[file.type];
  if (!ext) return { ok: false, error: "Formatos permitidos: PDF, PNG, JPG o WEBP." };
  const { supabase, userId } = await ctx();
  const path = `${userId}/horario-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("schedules").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { ok: false, error: "No fue posible subir el archivo." };
  const { data: prev } = await supabase.from("teachers").select("schedule_file_path").eq("id", userId).single();
  await supabase.from("teachers").update({ schedule_file_path: path }).eq("id", userId);
  if (prev?.schedule_file_path) await supabase.storage.from("schedules").remove([prev.schedule_file_path]);
  refresh();
  return { ok: true, message: "Horario original guardado como referencia." };
}

// ── Asignaturas y grupos que atiende ────────────────────────────────
export async function addAssignment(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const p = z.object({ subject_id: uuid, group_id: uuid, is_tutor: z.boolean() })
    .safeParse({ subject_id: fd.get("subject_id"), group_id: fd.get("group_id"), is_tutor: fd.get("is_tutor") === "on" });
  if (!p.success) return { ok: false, error: "Selecciona asignatura y grupo.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const { supabase, userId, schoolId, cycleId } = await ctx();
  const { error } = await supabase.from("teacher_assignments").insert({ ...p.data, teacher_id: userId, school_id: schoolId, cycle_id: cycleId });
  if (error) return fromDbError(error);
  revalidatePath("/perfil");
  return { ok: true, message: "Grupo agregado." };
}

export async function removeAssignment(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const { supabase } = await ctx();
  const { error } = await supabase.from("teacher_assignments").delete().eq("id", id);
  if (error) return fromDbError(error);
  revalidatePath("/perfil");
  return { ok: true, message: "Grupo retirado." };
}
