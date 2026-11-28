import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CalendarPlus, History } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { AppointmentCard } from "@/components/app/appointment-card";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CalendarArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Mis citas" };

export default async function GuardianAppointments({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { userId } = await requireSession(["guardian"]);
  const { vista } = await searchParams;
  const history = vista === "historial";
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  let q = supabase.from("appointments").select(APPOINTMENT_SELECT).eq("guardian_id", userId);
  q = history
    ? q.or(`starts_at.lt.${nowIso},status.in.(cancelled,rejected,attended,no_show)`).order("starts_at", { ascending: false }).limit(100)
    : q.gte("starts_at", nowIso).in("status", ["pending", "confirmed", "rescheduled"]).order("starts_at");
  const { data } = await q;
  const rows = (data ?? []) as AppointmentRow[];

  return (
    <>
      <PageHeader tone="mint" art={<CalendarArt className="w-20" day="✓" />} title="Mis citas" description="Consulta el estado de tus reuniones, sus acuerdos y comprobantes."
        actions={<Button asChild><Link href="/familia/agendar"><CalendarPlus /> Agendar</Link></Button>} />
      <div className="mb-5 inline-flex rounded-xl bg-sky-soft p-1" role="tablist">
        {[["Próximas", "/familia/citas", !history], ["Historial", "/familia/citas?vista=historial", history]].map(([label, href, active]) => (
          <Link key={String(label)} href={String(href)} role="tab" aria-selected={Boolean(active)}
            className={cn("rounded-lg px-4 py-2 text-sm font-medium", active ? "bg-white shadow-sm" : "text-muted")}>{label}</Link>
        ))}
      </div>
      {rows.length ? (
        <div className="space-y-3">{rows.map((a) => <AppointmentCard key={a.id} a={a} href={`/familia/citas/${a.id}`} perspective="guardian"
          highlight={a.awaiting_role === "guardian" && !history ? "Requiere tu respuesta" : undefined} />)}</div>
      ) : history ? (
        <EmptyState icon={History} title="Aún no hay historial" description="Aquí verás las reuniones pasadas, canceladas y sus acuerdos." />
      ) : (
        <EmptyState icon={CalendarDays} title="No tienes citas próximas" action={<Button asChild><Link href="/familia/agendar">Agendar una cita</Link></Button>} />
      )}
    </>
  );
}
