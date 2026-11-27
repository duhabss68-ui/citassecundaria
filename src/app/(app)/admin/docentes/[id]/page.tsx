import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileText, Trash2, Star } from "lucide-react";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { Avatar } from "@/components/app/avatar";
import { ActionButton } from "@/components/app/action-button";
import { AppointmentCard } from "@/components/app/appointment-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WEEKDAYS } from "@/lib/constants";
import { hhmm } from "@/lib/datetime";
import { setAccountStatus, removeTeacherAssignment } from "../../actions";
import { AssignTeacherForm } from "./assign-form";

export const metadata: Metadata = { title: "Docente" };

export default async function TeacherDetailAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireSession(["admin"]);
  const supabase = await createClient();
  const { data: p } = await supabase.from("profiles").select("*, private:profile_private(email, phone), teacher:teachers(*)").eq("id", id).eq("role", "teacher").maybeSingle();
  if (!p) notFound();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();
  const c = cycle?.id ?? "";
  const [{ data: wd }, { data: blocks }, { data: office }, { data: assigns }, { data: upcoming }, { data: groups }, { data: subjects }] = await Promise.all([
    supabase.from("teacher_workdays").select("*").eq("teacher_id", id).eq("cycle_id", c),
    supabase.from("teacher_schedule_blocks").select("*, group:groups(name, grade:grades(level)), subject:subjects(name)").eq("teacher_id", id).eq("cycle_id", c).order("starts_at"),
    supabase.from("office_hours").select("*").eq("teacher_id", id).eq("cycle_id", c).order("starts_at"),
    supabase.from("teacher_assignments").select("id, is_tutor, subject:subjects(name, color), group:groups(name, grade:grades(level))").eq("teacher_id", id).eq("cycle_id", c),
    supabase.from("appointments").select(APPOINTMENT_SELECT).eq("teacher_id", id).gte("starts_at", new Date().toISOString()).in("status", ["pending", "confirmed", "rescheduled"]).order("starts_at").limit(10),
    supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", c).order("name"),
    supabase.from("subjects").select("id, name").eq("is_active", true).order("name"),
  ]);
  const t = p.teacher as unknown as { title: string; slot_minutes: number; accepts_requests: boolean; schedule_file_path: string | null; default_location: string | null };
  const priv = p.private as unknown as { email: string; phone: string | null } | null;
  let fileUrl: string | null = null;
  if (t?.schedule_file_path) fileUrl = (await supabase.storage.from("schedules").createSignedUrl(t.schedule_file_path, 600)).data?.signedUrl ?? null;
  const gl = (g: unknown) => { const x = g as { name: string; grade: { level: number } | null } | null; return x ? `${x.grade?.level}° ${x.name}` : ""; };

  return (
    <>
      <PageHeader back={{ href: "/admin/docentes", label: "Docentes" }} title={`${t?.title ?? ""} ${p.full_name}`}
        description={`${priv?.email ?? ""}${priv?.phone ? ` · ${priv.phone}` : ""}`}
        actions={p.status === "active"
          ? <ActionButton variant="danger-soft" action={setAccountStatus.bind(null, id, "suspended")} confirm="Al desactivar al docente se cancelarán sus citas futuras y se notificará a las familias. ¿Continuar?">Desactivar cuenta</ActionButton>
          : <ActionButton variant="success" action={setAccountStatus.bind(null, id, "active")}>Activar cuenta</ActionButton>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>Horario semanal</CardTitle>
              {fileUrl && <a href={fileUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"><FileText className="size-4" /> Horario original</a>}</CardHeader>
            <CardContent>
              {(wd ?? []).length === 0 ? <p className="text-sm text-muted">El docente aún no registra su jornada.</p> : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {WEEKDAYS.map((d) => {
                    const w = wd!.find((x) => x.weekday === d.value);
                    if (!w) return null;
                    const items = [
                      ...(blocks ?? []).filter((b) => b.weekday === d.value).map((b) => ({ s: b.starts_at, e: b.ends_at, label: b.kind === "class" ? `${gl(b.group) || "Clase"} ${(b.subject as { name: string } | null)?.name ?? ""}` : `Administrativa${b.label ? ` · ${b.label}` : ""}`, tone: b.kind === "class" ? "bg-brand-50 text-brand-800" : "bg-slate-100 text-slate-700" })),
                      ...(office ?? []).filter((o) => o.weekday === d.value).map((o) => ({ s: o.starts_at, e: o.ends_at, label: o.is_active ? "Atención a familias" : "Atención (pausada)", tone: o.is_active ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-400 line-through" })),
                    ].sort((a, b) => a.s.localeCompare(b.s));
                    return (
                      <div key={d.value} className="rounded-xl border border-border p-3">
                        <p className="mb-2 text-sm font-semibold">{d.label} <span className="font-normal text-muted">{hhmm(w.starts_at)}–{hhmm(w.ends_at)}</span></p>
                        <ul className="space-y-1">{items.map((i, k) => <li key={k} className={`rounded-lg px-2 py-1 text-xs ${i.tone}`}><span className="tabular-nums">{hhmm(i.s)}–{hhmm(i.e)}</span> · {i.label}</li>)}</ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          <section>
            <h2 className="mb-3 text-lg font-semibold">Próximas citas</h2>
            <div className="space-y-3">{(upcoming ?? []).length ? (upcoming as AppointmentRow[]).map((a) => <AppointmentCard key={a.id} a={a} href={`/admin/citas?folio=${a.folio}`} perspective="teacher" />) : <p className="text-sm text-muted">Sin citas próximas.</p>}</div>
          </section>
        </div>
        <aside className="space-y-6">
          <Card className="p-5 text-center">
            <Avatar name={p.full_name} src={publicStorageUrl("avatars", p.avatar_path)} size={80} className="mx-auto" />
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-2.5"><dt className="text-xs text-muted">Duración de cita</dt><dd className="font-semibold">{t?.slot_minutes} min</dd></div>
              <div className="rounded-xl bg-slate-50 p-2.5"><dt className="text-xs text-muted">Solicitudes</dt><dd className="font-semibold">{t?.accepts_requests ? "Recibe" : "Pausadas"}</dd></div>
            </dl>
          </Card>
          <Card>
            <CardHeader><CardTitle>Grupos y asignaturas</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <ul className="space-y-1.5">
                {(assigns ?? []).map((a) => {
                  const s = a.subject as unknown as { name: string; color: string } | null;
                  return (
                    <li key={a.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm">
                      <span className="size-2 rounded-full" style={{ background: s?.color }} /><span className="font-medium">{gl(a.group)}</span><span className="flex-1 truncate text-muted">{s?.name}</span>
                      {a.is_tutor && <Star className="size-3.5 text-accent" aria-label="Tutor" />}
                      <ActionButton variant="ghost" size="icon" className="size-7" action={removeTeacherAssignment.bind(null, a.id)} aria-label="Quitar"><Trash2 /></ActionButton>
                    </li>
                  );
                })}
                {!(assigns ?? []).length && <li className="text-sm text-muted">Sin asignaciones.</li>}
              </ul>
              <AssignTeacherForm teacherId={id} groups={(groups ?? []).map((g) => ({ id: g.id, label: gl(g) }))} subjects={(subjects ?? []) as { id: string; name: string }[]} />
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
