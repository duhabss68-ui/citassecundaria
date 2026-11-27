"use client";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import listPlugin from "@fullcalendar/list";
import interactionPlugin from "@fullcalendar/interaction";
import esLocale from "@fullcalendar/core/locales/es";
import type { EventInput } from "@fullcalendar/core";
import { useEffect, useState } from "react";

/** Agenda interactiva (día / semana / mes / lista) en la zona horaria escolar. */
export function AgendaCalendar({ events, slotMin = "07:00:00", slotMax = "16:00:00", hiddenDays = [0, 6] }: {
  events: EventInput[]; slotMin?: string; slotMax?: string; hiddenDays?: number[];
}) {
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    setMobile(mq.matches);
    const on = () => setMobile(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  return (
    <div className="rounded-2xl border border-border/70 bg-surface p-3 shadow-soft sm:p-4">
      <FullCalendar
        key={mobile ? "m" : "d"}
        plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
        locale={esLocale}
        timeZone="America/Mexico_City"
        initialView={mobile ? "listWeek" : "timeGridWeek"}
        headerToolbar={mobile
          ? { left: "prev,next", center: "title", right: "today" }
          : { left: "prev,next today", center: "title", right: "timeGridDay,timeGridWeek,dayGridMonth,listWeek" }}
        footerToolbar={mobile ? { center: "listWeek,timeGridDay,dayGridMonth" } : undefined}
        buttonText={{ today: "Hoy", day: "Día", week: "Semana", month: "Mes", list: "Lista" }}
        hiddenDays={hiddenDays}
        slotMinTime={slotMin}
        slotMaxTime={slotMax}
        slotDuration="00:15:00"
        slotLabelInterval="01:00"
        allDaySlot
        allDayText="Día"
        nowIndicator
        height="auto"
        expandRows
        events={events}
        eventClick={(info) => { if (info.event.url) { info.jsEvent.preventDefault(); router.push(info.event.url); } }}
        noEventsText="Sin reuniones en este periodo"
        eventTimeFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
        slotLabelFormat={{ hour: "2-digit", minute: "2-digit", hour12: false }}
      />
    </div>
  );
}
