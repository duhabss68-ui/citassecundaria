import type { Metadata } from "next";
import { Ban, Trash2 } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { formatDayFull, formatTime, schoolDate } from "@/lib/datetime";
import { BlackoutForm } from "./blackout-form";
import { deleteBlackout } from "../actions";
import { CalendarArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Bloqueos" };

export default async function BlackoutsPage() {
  const { userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const { data } = await supabase.from("teacher_blackouts").select("*").eq("teacher_id", userId)
    .gte("ends_at", new Date().toISOString()).order("starts_at");

  return (
    <>
      <PageHeader tone="rose" art={<CalendarArt className="w-20" day="✕" />} title="Bloqueos temporales" description="Bloquea fechas u horas en las que no podrás atender (cursos, comisiones, permisos). Esos espacios dejan de ofrecerse de inmediato." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="space-y-3">
          {(data ?? []).length === 0 ? <EmptyState icon={Ban} title="Sin bloqueos activos" description="Tus horarios de atención se ofrecen con normalidad." /> :
            data!.map((b) => {
              const sameDay = schoolDate(b.starts_at) === schoolDate(b.ends_at);
              const allDay = formatTime(b.starts_at) === "00:00";
              return (
                <Card key={b.id} className="flex items-center gap-4 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-rose-soft text-[#c2255c]"><Ban className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{sameDay ? formatDayFull(b.starts_at) : `${formatDayFull(b.starts_at)} — ${formatDayFull(b.ends_at)}`}</p>
                    <p className="text-sm text-muted">{allDay ? "Todo el día" : `${formatTime(b.starts_at)} – ${formatTime(b.ends_at)} h`}{b.reason ? ` · ${b.reason}` : ""}</p>
                  </div>
                  <ActionButton variant="ghost" size="icon" action={deleteBlackout.bind(null, b.id)} confirm="¿Eliminar este bloqueo?" aria-label="Eliminar"><Trash2 /></ActionButton>
                </Card>
              );
            })}
        </section>
        <Card className="h-fit">
          <CardHeader><CardTitle>Nuevo bloqueo</CardTitle><CardDescription>Las citas ya agendadas no se cancelan automáticamente: te avisaremos si hay alguna.</CardDescription></CardHeader>
          <CardContent><BlackoutForm today={schoolDate()} /></CardContent>
        </Card>
      </div>
    </>
  );
}
