import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import type { EventInput } from "@fullcalendar/core";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { AgendaCalendar } from "@/components/app/agenda-calendar";
import { Button } from "@/components/ui/button";
import { STATUS_META } from "@/lib/constants";
import { addDays, hhmm, schoolDate } from "@/lib/datetime";
import type { AppointmentStatus } from "@/lib/types";
import { CalendarArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Agenda" };

export default async function AgendaPage() {
  const { userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const today = schoolDate();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();

  const [{ data: appts }, { data: office }, { data: blocks }, { data: cal }, { data: workdays }] = await Promise.all([
    supabase.from("appointments").select("id, starts_at, ends_at, status, student:students(full_name), guardian:profiles!appointments_guardian_id_fkey(full_name)")
      .eq("teacher_id", userId).gte("starts_at", addDays(today, -120)).lte("starts_at", addDays(today, 180))
      .not("status", "in", "(cancelled,rejected)"),
    supabase.from("office_hours").select("weekday, starts_at, ends_at").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? "").eq("is_active", true),
    supabase.from("teacher_schedule_blocks").select("weekday, starts_at, ends_at, kind").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
    supabase.from("school_calendar_events").select("title, starts_on, ends_on, kind, blocks_appointments"),
    supabase.from("teacher_workdays").select("starts_at, ends_at").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
  ]);

  const events: EventInput[] = [
    ...(appts ?? []).map((a) => {
      const meta = STATUS_META[a.status as AppointmentStatus];
      const g = a.guardian as unknown as { full_name: string } | null;
      const s = a.student as unknown as { full_name: string } | null;
      return {
        id: a.id, title: `${g?.full_name ?? "Familia"} · ${s?.full_name ?? ""}`, start: a.starts_at, end: a.ends_at,
        url: `/docente/citas/${a.id}`, backgroundColor: meta.calendar, borderColor: "#1B2A4A", textColor: meta.calendarText,
      };
    }),
    ...(office ?? []).map((o) => ({ daysOfWeek: [o.weekday % 7], startTime: hhmm(o.starts_at), endTime: hhmm(o.ends_at), display: "background", backgroundColor: "#22C29A" })),
    ...(blocks ?? []).map((b) => ({ daysOfWeek: [b.weekday % 7], startTime: hhmm(b.starts_at), endTime: hhmm(b.ends_at), display: "background", backgroundColor: b.kind === "class" ? "#94A3B8" : "#CBD5E1" })),
    ...(cal ?? []).map((e) => ({ title: e.title, start: e.starts_on, end: addDays(e.ends_on, 1), allDay: true, backgroundColor: e.kind === "activity" ? "#8FDCFB" : "#FFB3C8", borderColor: "#1B2A4A", textColor: "#1B2A4A" })),
  ];
  const starts = (workdays ?? []).map((w) => w.starts_at).sort();
  const ends = (workdays ?? []).map((w) => w.ends_at).sort();

  return (
    <>
      <PageHeader tone="sky" art={<CalendarArt className="w-20" />} title="Agenda" description="Tus reuniones por día, semana o mes. En verde, tus horarios de atención; en gris, clases y horas administrativas."
        actions={<Button asChild variant="outline"><a href="/api/reportes/agenda"><FileSpreadsheet /> Exportar a Excel</a></Button>} />
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-muted">
        {(["pending", "confirmed", "rescheduled", "attended", "no_show"] as AppointmentStatus[]).map((s) => (
          <li key={s} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: STATUS_META[s].calendar }} />{STATUS_META[s].short}</li>
        ))}
      </ul>
      <AgendaCalendar events={events} slotMin={starts[0] ? `${hhmm(starts[0]).slice(0, 2)}:00:00` : "07:00:00"} slotMax={ends.at(-1) ? `${String(Number(hhmm(ends.at(-1)!).slice(0, 2)) + 1).padStart(2, "0")}:00:00` : "16:00:00"} />
    </>
  );
}
