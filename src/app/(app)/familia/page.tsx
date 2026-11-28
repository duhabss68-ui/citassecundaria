import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, CalendarDays, Megaphone, ArrowRight, Handshake } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { AppointmentCard } from "@/components/app/appointment-card";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { CalendarArt, Conecti, KeyArt, ShieldArt, Star } from "@/components/art/illustrations";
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
      <section className="band relative flex flex-col gap-6 bg-sun px-5 py-7 sm:flex-row sm:items-center sm:px-9 sm:py-9 animate-fade-in">
        <Star className="absolute right-6 top-5 w-7 animate-twinkle" color="#fff" />
        <div className="relative flex-1">
          <p className="chip-tilt mb-3 bg-white text-ink">¡Hola, {firstName}!</p>
          <h1 className="max-w-xl font-display text-[34px] font-bold leading-[1] text-ink sm:text-[48px] text-balance">
            {rows.length ? <>Tienes <span className="tag-word">{rows.length}</span> {rows.length === 1 ? "reunión próxima" : "reuniones próximas"}</> : <>¿Quieres platicar con algún <span className="tag-word">maestro</span>?</>}
          </h1>
          <p className="mt-3 max-w-lg text-[17px] font-semibold text-ink/85">Agenda una cita en pocos pasos y recibe la confirmación aquí mismo.</p>
          {profile.status === "active" && approved > 0 && (
            <Button asChild size="xl" className="mt-5"><Link href="/familia/agendar"><CalendarPlus /> Agendar una cita</Link></Button>
          )}
        </div>
        <div className="relative hidden shrink-0 items-end sm:flex">
          <CalendarArt className="w-28 -rotate-6" day={String(new Date().getDate())} />
          <Conecti mood="feliz" className="-ml-4 w-28 animate-float" />
        </div>
      </section>

      {profile.status !== "active" || approved === 0 ? (
        <Card className="bg-sky-soft">
          <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:pt-6">
            <span className="grid size-16 shrink-0 -rotate-6 place-items-center rounded-full border-[2.5px] border-ink bg-white shadow-[0_4px_0_var(--ink)]">
              {pendingLinks ? <ShieldArt className="w-10" /> : <KeyArt className="w-11" />}
            </span>
            <div className="flex-1">
              <p className="font-display text-[20px] font-semibold text-ink">{pendingLinks ? "La escuela está revisando tu solicitud" : "Vincula a tus hijos para comenzar"}</p>
              <p className="text-[15px] font-semibold text-ink/80">{pendingLinks
                ? "Te avisaremos en cuanto la dirección confirme tu relación con el estudiante. Normalmente toma de 1 a 2 días hábiles."
                : "Sólo necesitas el código de vinculación de tu hijo, que te entrega la escuela."}</p>
            </div>
            <Button asChild variant={pendingLinks ? "outline" : "primary"}><Link href="/familia/hijos">{pendingLinks ? "Ver estado" : "Vincular ahora"}</Link></Button>
          </CardContent>
        </Card>
      ) : null}

      {awaiting.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-[22px] font-semibold text-ink">Requieren tu respuesta</h2>
          <div className="space-y-3">
            {awaiting.map((a) => <AppointmentCard key={a.id} a={a} href={`/familia/citas/${a.id}`} perspective="guardian"
              highlight={a.status === "rescheduled" ? "El docente propuso un nuevo horario" : "Invitación del docente"} />)}
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[22px] font-semibold text-ink">Próximas reuniones</h2>
            <Link href="/familia/citas" className="inline-flex items-center gap-1 text-sm font-semibold text-ink hover:underline">Ver todas <ArrowRight className="size-4" /></Link>
          </div>
          {rows.length ? (
            <div className="space-y-3">{rows.filter((r) => r.awaiting_role !== "guardian").map((a) => <AppointmentCard key={a.id} a={a} href={`/familia/citas/${a.id}`} perspective="guardian" />)}</div>
          ) : (
            <EmptyState icon={CalendarDays} title="No tienes reuniones programadas" description="Cuando agendes una cita aparecerá aquí con su estado." />
          )}
        </section>

        <aside className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><Megaphone className="size-4 text-tangerine" /> Avisos</CardTitle>
              <Link href="/avisos" className="text-sm font-semibold text-ink hover:underline">Ver todos</Link></CardHeader>
            <CardContent className="space-y-4">
              {(announcements ?? []).length ? announcements!.map((n) => (
                <div key={n.id}>
                  <p className="font-medium leading-snug">{n.title}</p>
                  <p className="line-clamp-2 text-sm text-muted">{n.body}</p>
                  <p className="mt-0.5 text-xs text-ink/50">{formatDate(n.published_at)}</p>
                </div>
              )) : <p className="text-sm text-muted">Sin avisos por ahora.</p>}
            </CardContent>
          </Card>
          {(agreements ?? []).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Handshake className="size-4 text-mint-dark" /> Acuerdos recientes</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {agreements!.map((n) => (
                  <div key={n.id} className="rounded-xl bg-ice p-3 text-sm">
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
