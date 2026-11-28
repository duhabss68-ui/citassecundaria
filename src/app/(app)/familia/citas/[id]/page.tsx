import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, GraduationCap, Hash, MessageSquareText, Handshake, ListChecks, CheckCircle2 } from "lucide-react";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, teacherName, groupLabel, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Avatar } from "@/components/app/avatar";
import { AppointmentTimeline } from "@/components/app/appointment-timeline";
import { AppointmentActionsPanel } from "@/components/app/appointment-actions-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REASONS, STATUS_META } from "@/lib/constants";
import { formatDayFull, formatRange, formatDate } from "@/lib/datetime";
import type { AppointmentEvent, AppointmentNote, SchoolPolicies } from "@/lib/types";

export const metadata: Metadata = { title: "Detalle de cita" };

export default async function GuardianAppointmentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await requireSession(["guardian"]);
  const supabase = await createClient();

  const { data } = await supabase.from("appointments").select(APPOINTMENT_SELECT).eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as AppointmentRow;

  const [{ data: events }, { data: notes }, { data: policy }] = await Promise.all([
    supabase.from("appointment_events").select("*").eq("appointment_id", id).order("created_at"),
    supabase.from("appointment_notes").select("*").eq("appointment_id", id).order("created_at"),
    supabase.from("school_policies").select("max_advance_days").eq("school_id", profile.school_id).single<Pick<SchoolPolicies, "max_advance_days">>(),
  ]);
  const tName = teacherName(a);

  return (
    <>
      <PageHeader back={{ href: "/familia/citas", label: "Mis citas" }} eyebrow={`Folio ${a.folio}`} title={`Reunión con ${tName}`}
        description={STATUS_META[a.status].description} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5 sm:pt-6">
              <div className="mb-5 flex items-center gap-4">
                <Avatar name={a.teacher?.profile?.full_name ?? tName} src={publicStorageUrl("avatars", a.teacher?.profile?.avatar_path)} size={56} />
                <div className="min-w-0 flex-1"><p className="font-display text-[22px] font-semibold text-ink">{tName}</p><StatusBadge status={a.status} /></div>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  { icon: CalendarDays, k: "Fecha", v: formatDayFull(a.starts_at) },
                  { icon: Clock, k: "Hora", v: formatRange(a.starts_at, a.ends_at) },
                  { icon: MapPin, k: "Lugar", v: a.location },
                  { icon: GraduationCap, k: "Estudiante", v: `${a.student?.full_name ?? ""} ${groupLabel(a) ? `· ${groupLabel(a)}` : ""}` },
                  { icon: MessageSquareText, k: "Motivo", v: REASONS[a.reason_category].label },
                  { icon: Hash, k: "Folio", v: a.folio },
                ].map(({ icon: I, k, v }) => (
                  <div key={k} className="flex gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-soft text-ink/80"><I className="size-[18px]" /></span>
                    <div><dt className="text-xs font-medium text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>
                  </div>
                ))}
              </dl>
              {a.reason_text && <p className="mt-5 rounded-xl bg-ice p-4 text-[15px] text-ink/80">“{a.reason_text}”</p>}
              {a.last_message && <p className="mt-3 rounded-xl bg-sky-soft p-4 text-[15px] text-ink"><span className="font-semibold">Mensaje del docente:</span> {a.last_message}</p>}
              {a.cancel_reason && <p className="mt-3 rounded-xl bg-sky-soft p-4 text-[15px]"><span className="font-semibold">Motivo de cancelación:</span> {a.cancel_reason}</p>}
            </CardContent>
          </Card>

          {(notes ?? []).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Handshake className="size-5 text-mint-dark" /> Acuerdos y compromisos</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {(notes as AppointmentNote[]).map((n) => (
                  <div key={n.id} className="flex gap-3 rounded-xl border-2 border-ink p-4">
                    {n.kind === "commitment" ? (n.completed_at ? <CheckCircle2 className="mt-0.5 size-5 text-mint-dark" /> : <ListChecks className="mt-0.5 size-5 text-tangerine" />) : <Handshake className="mt-0.5 size-5 text-ink" />}
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{n.kind === "commitment" ? "Compromiso" : "Acuerdo"}
                        {n.due_on && ` · fecha límite ${formatDate(n.due_on + "T18:00:00Z")}`}{n.completed_at && " · cumplido"}</p>
                      <p className="mt-1">{n.body}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Historial de la cita</CardTitle></CardHeader>
            <CardContent><AppointmentTimeline events={(events ?? []) as AppointmentEvent[]} /></CardContent>
          </Card>
        </div>
        <aside>
          <Card className="p-4 lg:sticky lg:top-24">
            <AppointmentActionsPanel role="guardian" counterpartName={tName} maxAdvanceDays={policy?.max_advance_days ?? 30}
              appointment={{ id: a.id, folio: a.folio, status: a.status, awaiting_role: a.awaiting_role, starts_at: a.starts_at, ends_at: a.ends_at,
                teacher_id: a.teacher_id, student_id: a.student_id, location: a.location }} />
          </Card>
        </aside>
      </div>
    </>
  );
}
