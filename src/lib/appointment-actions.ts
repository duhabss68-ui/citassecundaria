"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dispatchSoon } from "@/lib/notifications/dispatcher";
import { fromDbError, type ActionResult } from "@/lib/action-result";
import type { ReasonCategory, Slot } from "@/lib/types";

const uuid = z.string().uuid();
const reason = z.enum(["academic", "behavior", "attendance", "activities", "grades", "follow_up", "guidance", "other"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const message = z.string().trim().max(500).optional().nullable();

function done(paths: string[] = ["/familia", "/docente", "/admin"]) {
  paths.forEach((p) => revalidatePath(p, "layout"));
  // Envío de correos/WhatsApp después de responder al usuario
  after(dispatchSoon);
}

/** Espacios disponibles (sólo horarios autorizados; validado en servidor por RLS/RPC). */
export async function fetchSlots(input: { teacherId: string; studentId: string | null; from: string; to: string; excludeAppointment?: string })
  : Promise<ActionResult<Slot[]>> {
  const p = z.object({ teacherId: uuid, studentId: uuid.nullable(), from: isoDate, to: isoDate, excludeAppointment: uuid.optional() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Solicitud inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_available_slots", {
    p_teacher: p.data.teacherId, p_student: p.data.studentId, p_from: p.data.from, p_to: p.data.to,
    p_exclude_appointment: p.data.excludeAppointment ?? null,
  });
  if (error) return fromDbError(error, "No fue posible consultar la disponibilidad.");
  return { ok: true, data: (data ?? []) as Slot[] };
}

export async function requestAppointment(input: {
  studentId: string; teacherId: string; startsAt: string; reason: ReasonCategory; reasonText?: string;
}): Promise<ActionResult<{ id: string; folio: string }>> {
  const p = z.object({
    studentId: uuid, teacherId: uuid, startsAt: z.string().datetime({ offset: true }), reason,
    reasonText: z.string().trim().max(500, "Máximo 500 caracteres.").optional(),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos inválidos." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_appointment", {
    p_student: p.data.studentId, p_teacher: p.data.teacherId, p_starts_at: p.data.startsAt,
    p_reason_category: p.data.reason, p_reason_text: p.data.reasonText || null,
  });
  if (error) return fromDbError(error, "No fue posible registrar la solicitud.");
  done();
  return { ok: true, data: { id: data.id, folio: data.folio }, message: "Solicitud enviada." };
}

export async function respondAppointment(id: string, accept: boolean, msg?: string): Promise<ActionResult> {
  const p = z.object({ id: uuid, msg: message }).safeParse({ id, msg });
  if (!p.success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_appointment", { p_appointment: id, p_accept: accept, p_message: p.data.msg || null });
  if (error) return fromDbError(error);
  done();
  return { ok: true, message: accept ? "Cita confirmada." : "Respuesta enviada." };
}

export async function rescheduleAppointment(id: string, newStartsAt: string, msg?: string): Promise<ActionResult> {
  const p = z.object({ id: uuid, newStartsAt: z.string().datetime({ offset: true }), msg: message }).safeParse({ id, newStartsAt, msg });
  if (!p.success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_appointment", {
    p_appointment: id, p_new_starts_at: p.data.newStartsAt, p_message: p.data.msg || null,
  });
  if (error) return fromDbError(error);
  done();
  return { ok: true, message: "Se envió la propuesta de nuevo horario." };
}

export async function cancelAppointment(id: string, reasonText?: string): Promise<ActionResult> {
  const p = z.object({ id: uuid, reasonText: message }).safeParse({ id, reasonText });
  if (!p.success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_appointment", { p_appointment: id, p_reason: p.data.reasonText || null });
  if (error) return fromDbError(error);
  done();
  return { ok: true, message: "Cita cancelada." };
}

export async function markAttendance(id: string, attended: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_attendance", { p_appointment: id, p_attended: attended });
  if (error) return fromDbError(error);
  done(["/docente", "/admin"]);
  return { ok: true, message: attended ? "Asistencia registrada." : "Inasistencia registrada." };
}

export async function inviteGuardian(input: {
  studentId: string; guardianId: string; startsAt: string; reason: ReasonCategory; message?: string; location?: string;
}): Promise<ActionResult<{ id: string }>> {
  const p = z.object({
    studentId: uuid, guardianId: uuid, startsAt: z.string().datetime({ offset: true }), reason,
    message: z.string().trim().max(500).optional(), location: z.string().trim().max(120).optional(),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: "Revisa los datos de la invitación." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_guardian", {
    p_student: p.data.studentId, p_guardian: p.data.guardianId, p_starts_at: p.data.startsAt,
    p_reason_category: p.data.reason, p_message: p.data.message || null, p_location: p.data.location || null,
  });
  if (error) return fromDbError(error);
  done();
  return { ok: true, data: { id: data.id }, message: "Invitación enviada a la familia." };
}

// ── Acuerdos, compromisos y observaciones ───────────────────────────
export async function addNote(input: { appointmentId: string; kind: "agreement" | "commitment" | "private"; body: string; shared: boolean; dueOn?: string }): Promise<ActionResult> {
  const p = z.object({
    appointmentId: uuid, kind: z.enum(["agreement", "commitment", "private"]),
    body: z.string().trim().min(2, "Escribe el contenido.").max(2000), shared: z.boolean(), dueOn: isoDate.optional().or(z.literal("")),
  }).safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos inválidos." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("appointment_notes").insert({
    appointment_id: p.data.appointmentId, author_id: user?.id, kind: p.data.kind, body: p.data.body,
    shared_with_guardian: p.data.kind === "private" ? false : p.data.shared,
    due_on: p.data.kind === "commitment" && p.data.dueOn ? p.data.dueOn : null,
  });
  if (error) return fromDbError(error);
  revalidatePath(`/docente/citas/${p.data.appointmentId}`);
  return { ok: true, message: "Registro guardado." };
}

export async function toggleCommitment(noteId: string, completed: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(noteId).success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.from("appointment_notes")
    .update({ completed_at: completed ? new Date().toISOString() : null }).eq("id", noteId);
  if (error) return fromDbError(error);
  revalidatePath("/docente", "layout");
  return { ok: true, message: completed ? "Compromiso cumplido." : "Compromiso reabierto." };
}

export async function deleteNote(noteId: string): Promise<ActionResult> {
  if (!uuid.safeParse(noteId).success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.from("appointment_notes").delete().eq("id", noteId);
  if (error) return fromDbError(error);
  revalidatePath("/docente", "layout");
  return { ok: true, message: "Registro eliminado." };
}

export async function markNotificationsRead(ids?: string[]): Promise<ActionResult> {
  const supabase = await createClient();
  let q = supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  if (ids?.length) q = q.in("id", ids.filter((i) => uuid.safeParse(i).success));
  const { error } = await q;
  if (error) return fromDbError(error);
  revalidatePath("/", "layout");
  return { ok: true };
}
