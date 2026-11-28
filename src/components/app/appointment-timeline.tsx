import { STATUS_META } from "@/lib/constants";
import { formatDateTime, relativeFromNow } from "@/lib/datetime";
import type { AppointmentEvent } from "@/lib/types";

const ACTION_LABEL: Record<string, string> = {
  requested: "Solicitud enviada por la familia", invited: "Invitación enviada por el docente",
  confirmed: "Cita confirmada", rejected: "Solicitud rechazada", cancelled: "Cita cancelada",
  rescheduled: "Cambio de horario", attended: "Reunión atendida", no_show: "La familia no asistió", updated: "Actualización",
};
const ROLE: Record<string, string> = { guardian: "Familia", teacher: "Docente", admin: "Dirección" };

export function AppointmentTimeline({ events }: { events: AppointmentEvent[] }) {
  return (
    <ol className="relative space-y-5 border-l-[3px] border-dashed border-ink/30 pl-7">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[38px] top-0.5 size-5 rounded-full border-[2.5px] border-ink"
            style={{ background: e.to_status ? STATUS_META[e.to_status].calendar : "#94A3B8" }} aria-hidden />
          <p className="font-display text-[17px] font-semibold text-ink">{ACTION_LABEL[e.action] ?? e.action}</p>
          <p className="text-xs text-muted">
            {e.actor_role ? `${ROLE[e.actor_role]} · ` : "Sistema · "}
            <time dateTime={e.created_at} title={formatDateTime(e.created_at)}>{relativeFromNow(e.created_at)}</time>
          </p>
          {e.action === "rescheduled" && e.to_starts_at && (
            <p className="mt-1 text-sm font-semibold text-ink/80">Nuevo horario: {formatDateTime(e.to_starts_at)}</p>
          )}
          {e.note && <p className="mt-1.5 rounded-xl border-2 border-ink/15 bg-sun-soft px-3 py-2 text-sm font-semibold text-ink">“{e.note}”</p>}
        </li>
      ))}
    </ol>
  );
}
