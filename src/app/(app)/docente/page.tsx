import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck2, Inbox, CalendarRange, ListChecks, Clock, ArrowRight, Sparkles, MapPin } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { AppointmentCard } from "@/components/app/appointment-card";
import { StatCard } from "@/components/app/stat-card";
import { StatusBadge } from "@/components/app/status-badge";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { ClockArt, Conecti, Sparkle } from "@/components/art/illustrations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { REASONS } from "@/lib/constants";
import { addDays, formatDayFull, formatTime, schoolDate, schoolDateTimeToIso } from "@/lib/datetime";

export const metadata: Metadata = { title: "Hoy" };

export default async function TeacherHome() {
  const { profile, userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const today = schoolDate();
  const dayStart = schoolDateTimeToIso(today, "00:00");
  const dayEnd = schoolDateTimeToIso(addDays(today, 1), "00:00");
  const weekEnd = schoolDateTimeToIso(addDays(today, 7), "00:00");
  const nowIso = new Date().toISOString();

  const [{ data: todayRows }, { data: requests }, week, commitments, { count: officeCount }] = await Promise.all([
    supabase.from("appointments").select(APPOINTMENT_SELECT).eq("teacher_id", userId).gte("starts_at", dayStart).lt("starts_at", dayEnd)
      .in("status", ["pending", "confirmed", "rescheduled", "attended", "no_show"]).order("starts_at"),
    supabase.from("appointments").select(APPOINTMENT_SELECT).eq("teacher_id", userId).eq("awaiting_role", "teacher").gt("starts_at", nowIso).order("starts_at").limit(4),
    supabase.from("appointments").select("id", { count: "exact", head: true }).eq("teacher_id", userId).in("status", ["confirmed", "rescheduled"]).gte("starts_at", nowIso).lt("starts_at", weekEnd),
    supabase.from("appointment_notes").select("id", { count: "exact", head: true }).eq("author_id", userId).eq("kind", "commitment").is("completed_at", null),
    supabase.from("office_hours").select("id", { count: "exact", head: true }).eq("teacher_id", userId).eq("is_active", true),
  ]);
  const agenda = (todayRows ?? []) as AppointmentRow[];
  const pending = (requests ?? []) as AppointmentRow[];

  return (
    <div className="space-y-8">
      <header className="band relative flex items-center gap-5 bg-mint-light px-5 py-6 sm:px-8 sm:py-7 animate-fade-in">
        <Sparkle className="absolute right-6 top-5 w-6 animate-twinkle" color="#fff" />
        <div className="min-w-0 flex-1">
          <p className="chip-tilt mb-2 bg-white text-ink">{formatDayFull(new Date())}</p>
          <h1 className="font-display text-[32px] font-bold leading-[1] text-ink sm:text-[44px]">¡Buen día, <span className="tag-word">{profile.full_name.split(" ")[0]}</span>!</h1>
          <p className="mt-2 text-[16px] font-semibold text-ink/80">{agenda.length ? `Hoy tienes ${agenda.length} ${agenda.length === 1 ? "reunión" : "reuniones"}.` : "Hoy no tienes reuniones agendadas."}{pending.length ? ` ${pending.length} solicitud(es) esperan tu respuesta.` : ""}</p>
        </div>
        <div className="hidden shrink-0 items-end sm:flex"><ClockArt className="w-24 -rotate-6" /><Conecti className="-ml-3 w-24 animate-float" /></div>
      </header>

      {!officeCount && (
        <Card className="overflow-hidden border-ink">
          <CardContent className="flex flex-col gap-4 bg-sun-soft pt-5 sm:flex-row sm:items-center sm:pt-6">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-mint-light text-ink"><Sparkles className="size-6" /></span>
            <div className="flex-1">
              <p className="font-semibold">Configura tu horario de atención</p>
              <p className="text-sm text-muted">Registra tu jornada y clases, y habilita los espacios libres en los que puedes recibir a las familias.</p>
            </div>
            <Button asChild variant="success"><Link href="/docente/horario">Configurar ahora</Link></Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Citas hoy" value={agenda.length} icon={CalendarCheck2} />
        <StatCard label="Solicitudes por responder" value={pending.length} icon={Inbox} tone="amber" />
        <StatCard label="Confirmadas (7 días)" value={week.count ?? 0} icon={CalendarRange} tone="emerald" />
        <StatCard label="Compromisos abiertos" value={commitments.count ?? 0} icon={ListChecks} tone="violet" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Agenda de hoy</CardTitle>
            <Link href="/docente/agenda" className="text-sm font-semibold text-ink hover:underline">Ver agenda completa</Link>
          </CardHeader>
          <CardContent>
            {agenda.length ? (
              <ol className="space-y-3">
                {agenda.map((a) => {
                  const isNow = new Date(a.starts_at) <= new Date() && new Date(a.ends_at) > new Date();
                  return (
                    <li key={a.id}>
                      <Link href={`/docente/citas/${a.id}`} className={`flex gap-4 rounded-xl border p-3.5 transition-colors hover:bg-ice ${isNow ? "border-ink ring-4 ring-sun" : "border-ink/25"}`}>
                        <div className="w-14 shrink-0 text-center">
                          <p className="text-lg font-bold tabular-nums">{formatTime(a.starts_at)}</p>
                          <p className="text-xs text-muted tabular-nums">{formatTime(a.ends_at)}</p>
                        </div>
                        <div className="min-w-0 flex-1 border-l border-ink/25 pl-4">
                          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{a.guardian?.full_name}</p><StatusBadge status={a.status} short />{isNow && <span className="text-xs font-bold text-ink">AHORA</span>}</div>
                          <p className="text-sm text-muted">{a.student?.full_name} · {REASONS[a.reason_category].label}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted"><MapPin className="size-3" />{a.location}</p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            ) : <EmptyState icon={Clock} title="Sin reuniones hoy" description="Disfruta tu jornada. Las nuevas solicitudes aparecerán aquí." className="border-none bg-transparent py-8" />}
          </CardContent>
        </Card>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[22px] font-semibold text-ink">Solicitudes nuevas</h2>
            {pending.length > 0 && <Link href="/docente/solicitudes" className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline">Responder <ArrowRight className="size-4" /></Link>}
          </div>
          {pending.length ? (
            <div className="space-y-3">{pending.map((a) => <AppointmentCard key={a.id} a={a} href={`/docente/citas/${a.id}`} perspective="teacher" />)}</div>
          ) : <EmptyState icon={Inbox} title="Todo al día" description="No tienes solicitudes pendientes." />}
        </section>
      </div>
    </div>
  );
}
