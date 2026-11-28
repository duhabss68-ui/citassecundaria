import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, GraduationCap, Hash, MessageSquareText, Phone, Mail, History } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, groupLabel, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Avatar } from "@/components/app/avatar";
import { AppointmentTimeline } from "@/components/app/appointment-timeline";
import { AppointmentActionsPanel } from "@/components/app/appointment-actions-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REASONS } from "@/lib/constants";
import { formatDayFull, formatRange, formatDate } from "@/lib/datetime";
import type { AppointmentEvent, AppointmentNote } from "@/lib/types";
import { NotesManager } from "./notes-manager";

export const metadata: Metadata = { title: "Detalle de cita" };

export default async function TeacherAppointmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const { data } = await supabase.from("appointments").select(APPOINTMENT_SELECT).eq("id", id).eq("teacher_id", userId).maybeSingle();
  if (!data) notFound();
  const a = data as AppointmentRow;

  const [{ data: events }, { data: notes }, { data: contact }, { data: previous }] = await Promise.all([
    supabase.from("appointment_events").select("*").eq("appointment_id", id).order("created_at"),
    supabase.from("appointment_notes").select("*").eq("appointment_id", id).order("created_at"),
    supabase.from("profile_private").select("email, phone").eq("id", a.guardian_id).maybeSingle(),
    supabase.from("appointments").select("id, starts_at, status, reason_category").eq("teacher_id", userId).eq("student_id", a.student_id)
      .neq("id", id).lt("starts_at", a.starts_at).order("starts_at", { ascending: false }).limit(5),
  ]);
  const guardian = a.guardian?.full_name ?? "Familia";

  return (
    <>
      <PageHeader back={{ href: "/docente/agenda", label: "Agenda" }} eyebrow={`Folio ${a.folio}`} title={`Reunión con ${guardian}`} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5 sm:pt-6">
              <div className="mb-5 flex flex-wrap items-center gap-4">
                <Avatar name={guardian} size={56} />
                <div className="min-w-0 flex-1">
                  <p className="text-[22px] font-semibold text-ink">{guardian}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    {contact?.phone && <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-1 hover:text-ink"><Phone className="size-3.5" />{contact.phone}</a>}
                    {contact?.email && !contact.email.endsWith(".invalid") && <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1 hover:text-ink"><Mail className="size-3.5" />{contact.email}</a>}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: CalendarDays, k: "Fecha", v: formatDayFull(a.starts_at) },
                  { icon: Clock, k: "Hora", v: formatRange(a.starts_at, a.ends_at) },
                  { icon: MapPin, k: "Lugar", v: a.location },
                  { icon: GraduationCap, k: "Estudiante", v: `${a.student?.full_name ?? ""} · ${groupLabel(a)}` },
                  { icon: MessageSquareText, k: "Motivo", v: REASONS[a.reason_category].label },
                  { icon: Hash, k: "Origen", v: a.initiated_by === "teacher" ? "Invitación del docente" : "Solicitud de la familia" },
                ].map(({ icon: I, k, v }) => (
                  <div key={k} className="flex gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-soft text-ink/80"><I className="size-[18px]" /></span>
                    <div><dt className="text-xs font-medium text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
                  </div>
                ))}
              </dl>
              {a.reason_text && <p className="mt-5 rounded-xl bg-ice p-4 text-[15px] text-ink/80">“{a.reason_text}”</p>}
              {a.cancel_reason && <p className="mt-3 rounded-xl bg-sky-soft p-4 text-[15px]"><span className="font-semibold">Motivo de cancelación:</span> {a.cancel_reason}</p>}
            </CardContent>
          </Card>

          <NotesManager appointmentId={a.id} notes={(notes ?? []) as AppointmentNote[]} />

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Historial de la cita</CardTitle></CardHeader>
              <CardContent><AppointmentTimeline events={(events ?? []) as AppointmentEvent[]} /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4" /> Reuniones anteriores</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {(previous ?? []).length ? previous!.map((p) => (
                  <a key={p.id} href={`/docente/citas/${p.id}`} className="flex items-center justify-between rounded-xl border border-line p-3 text-sm hover:bg-ice">
                    <span><span className="font-medium">{formatDate(p.starts_at)}</span><span className="block text-muted">{REASONS[p.reason_category as keyof typeof REASONS].label}</span></span>
                    <StatusBadge status={p.status} short />
                  </a>
                )) : <p className="text-sm text-muted">Es la primera reunión registrada con esta familia sobre {a.student?.full_name}.</p>}
              </CardContent>
            </Card>
          </div>
        </div>
        <aside>
          <Card className="p-4 lg:sticky lg:top-24">
            <AppointmentActionsPanel role="teacher" counterpartName={guardian} maxAdvanceDays={30}
              appointment={{ id: a.id, folio: a.folio, status: a.status, awaiting_role: a.awaiting_role, starts_at: a.starts_at, ends_at: a.ends_at,
                teacher_id: a.teacher_id, student_id: a.student_id, location: a.location }} />
          </Card>
        </aside>
      </div>
    </>
  );
}
