import type { Metadata } from "next";
import { CalendarOff, Trash2 } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CALENDAR_KIND } from "@/lib/constants";
import { formatDayFull, hhmm, schoolDate } from "@/lib/datetime";
import type { CalendarEventKind } from "@/lib/types";
import { deleteCalendarEvent } from "../actions";
import { CalendarEventForm } from "./event-form";
import { CalendarArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Calendario escolar" };

export default async function SchoolCalendar() {
  await requireSession(["admin"]);
  const supabase = await createClient();
  const { data } = await supabase.from("school_calendar_events").select("*").gte("ends_on", schoolDate()).order("starts_on");
  return (
    <>
      <PageHeader tone="rose" art={<CalendarArt className="w-20" />} title="Calendario escolar" description="Días festivos, suspensiones y actividades. Si bloquean la atención, ningún docente podrá recibir citas en esas fechas u horas." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="space-y-3">
          {(data ?? []).length === 0 ? <EmptyState icon={CalendarOff} title="Sin eventos próximos" /> : data!.map((e) => {
            const k = CALENDAR_KIND[e.kind as CalendarEventKind];
            return (
              <Card key={e.id} className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{e.title}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${k.tone}`}>{k.label}</span>
                    {!e.blocks_appointments && <span className="text-xs text-muted">(no bloquea citas)</span>}</div>
                  <p className="text-sm text-muted">{formatDayFull(e.starts_on + "T18:00:00Z")}{e.ends_on !== e.starts_on && ` — ${formatDayFull(e.ends_on + "T18:00:00Z")}`}
                    {e.starts_at && ` · ${hhmm(e.starts_at)}–${hhmm(e.ends_at)} h`}</p>
                </div>
                <ActionButton variant="ghost" size="icon" action={deleteCalendarEvent.bind(null, e.id)} confirm="¿Eliminar el evento?" aria-label="Eliminar"><Trash2 /></ActionButton>
              </Card>
            );
          })}
        </section>
        <Card className="h-fit"><CardHeader><CardTitle>Nuevo evento</CardTitle></CardHeader><CardContent><CalendarEventForm /></CardContent></Card>
      </div>
    </>
  );
}
