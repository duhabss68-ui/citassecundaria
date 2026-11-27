import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ShieldAlert, UserPlus, CalendarDays, Megaphone, ArrowRight, Handshake } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { AppointmentCard } from "@/components/app/appointment-card";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/datetime";

export const metadata: Metadata = { title: "Inicio" };

export default async function GuardianHome() {
  const { profile, userId } = await requireSession(["guardian"]);
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [{ data: upcoming }, { data: links }, { data: announcements }, { data: agreements }] = await Promise.all([
    supabase.from("appointments").select(APPOINTMENT_SELECT).eq("guardian_id", userId)
      .in("status", ["pending", "confirmed", "rescheduled"]).gte("starts_at", nowIso).order("starts_at").limit(5),
    supabase.from("guardian_students").select("status"),
    supabase.from("announcements").select("id, title, body, published_at, pinned").order("pinned", { ascending: false }).order("published_at", { ascending: false }).limit(3),
    supabase.from("appointment_notes").select("id, kind, body, due_on, completed_at, created_at").order("created_at", { ascending: false }).limit(4),
  ]);

  const rows = (upcoming ?? []) as AppointmentRow[];
  const approved = (links ?? []).filter((l) => l.status === "approved").length;
  const pendingLinks = (links ?? []).filter((l) => l.status === "pending").length;
  const firstName = profile.full_name.split(" ")[0];
  const awaiting = rows.filter((r) => r.awaiting_role === "guardian");

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-brand-800 p-6 text-white shadow-lift sm:p-8 animate-fade-in">
        <div aria-hidden className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-24 right-24 size-48 rounded-full bg-white/5" />
        <p className="relative text-sm font-medium text-white/75">¡Hola, {firstName}!</p>
        <h1 className="relative mt-1 max-w-lg text-2xl font-bold leading-tight sm:text-3xl text-balance">
          {rows.length ? `Tienes ${rows.length} ${rows.length === 1 ? "reunión próxima" : "reuniones próximas"}` : "¿Quieres hablar con algún docente?"}
        </h1>
        <p className="relative mt-2 max-w-lg text-white/80">Agenda una cita en pocos pasos y recibe la confirmación aquí mismo.</p>
        {profile.status === "active" && approved > 0 && (
          <Button asChild variant="accent" size="lg" className="relative mt-5"><Link href="/familia/agendar"><CalendarPlus /> Agendar una cita</Link></Button>
        )}
      </section>

      {profile.status !== "active" || approved === 0 ? (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:pt-6">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700">
              {pendingLinks ? <ShieldAlert className="size-6" /> : <UserPlus className="size-6" />}
            </span>
            <div className="flex-1">
              <p className="font-semibold text-amber-900">{pendingLinks ? "La escuela está revisando tu solicitud" : "Vincula a tus hijos para comenzar"}</p>
              <p className="text-sm text-amber-800">{pendingLinks
                ? "Te avisaremos en cuanto la dirección confirme tu relación con el estudiante. Normalmente toma de 1 a 2 días hábiles."
                : "Necesitas la CURP de tu hijo y el código de vinculación que te entrega la escuela."}</p>
            </div>
            <Button asChild variant={pendingLinks ? "outline" : "primary"}><Link href="/familia/hijos">{pendingLinks ? "Ver estado" : "Vincular ahora"}</Link></Button>
          </CardContent>
        </Card>
      ) : null}

      {awaiting.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Requieren tu respuesta</h2>
          <div className="space-y-3">
            {awaiting.map((a) => <AppointmentCard key={a.id} a={a} href={`/familia/citas/${a.id}`} perspective="guardian"
              highlight={a.status === "rescheduled" ? "El docente propuso un nuevo horario" : "Invitación del docente"} />)}
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Próximas reuniones</h2>
            <Link href="/familia/citas" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">Ver todas <ArrowRight className="size-4" /></Link>
          </div>
          {rows.length ? (
            <div className="space-y-3">{rows.filter((r) => r.awaiting_role !== "guardian").map((a) => <AppointmentCard key={a.id} a={a} href={`/familia/citas/${a.id}`} perspective="guardian" />)}</div>
          ) : (
            <EmptyState icon={CalendarDays} title="No tienes reuniones programadas" description="Cuando agendes una cita aparecerá aquí con su estado." />
          )}
        </section>

        <aside className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-accent" /> Avisos</CardTitle>
              <Link href="/avisos" className="text-sm font-semibold text-brand hover:underline">Ver todos</Link></CardHeader>
            <CardContent className="space-y-4">
              {(announcements ?? []).length ? announcements!.map((n) => (
                <div key={n.id}>
                  <p className="font-medium leading-snug">{n.title}</p>
                  <p className="line-clamp-2 text-sm text-muted">{n.body}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDate(n.published_at)}</p>
                </div>
              )) : <p className="text-sm text-muted">Sin avisos por ahora.</p>}
            </CardContent>
          </Card>
          {(agreements ?? []).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Handshake className="size-4 text-emerald-600" /> Acuerdos recientes</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {agreements!.map((n) => (
                  <div key={n.id} className="rounded-xl bg-slate-50 p-3 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{n.kind === "commitment" ? "Compromiso" : "Acuerdo"}{n.due_on ? ` · para el ${formatDate(n.due_on + "T18:00:00Z")}` : ""}</p>
                    <p className="mt-0.5">{n.body}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
