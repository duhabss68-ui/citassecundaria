import { Clock, CheckCircle2, CalendarClock, XCircle, Ban, BadgeCheck, UserX } from "lucide-react";
import { STATUS_META } from "@/lib/constants";
import type { AppointmentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<AppointmentStatus, typeof Clock> = {
  pending: Clock, confirmed: CheckCircle2, rescheduled: CalendarClock, cancelled: XCircle,
  rejected: Ban, attended: BadgeCheck, no_show: UserX,
};

/** Estado de una cita: píldora tipo calcomanía con icono + texto (nunca sólo color). */
export function StatusBadge({ status, short, className }: { status: AppointmentStatus; short?: boolean; className?: string }) {
  const meta = STATUS_META[status];
  const Icon = ICONS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-2.5 py-0.5 font-display text-[13px] font-semibold", meta.tone, className)}>
      <Icon className="size-3.5" aria-hidden />
      {short ? meta.short : meta.label}
    </span>
  );
}

export function StatusIcon({ status, className }: { status: AppointmentStatus; className?: string }) {
  const Icon = ICONS[status];
  return <Icon className={className} aria-hidden />;
}
