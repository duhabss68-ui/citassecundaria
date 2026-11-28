import { STATUS_META } from "@/lib/constants";
import type { AppointmentStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Estado de una cita: punto de color + texto (nunca sólo color). */
export function StatusBadge({ status, short, className }: { status: AppointmentStatus; short?: boolean; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[14px] font-semibold", meta.tone, className)}>
      <span className={cn("size-2 rounded-full", meta.dot)} aria-hidden />
      {short ? meta.short : meta.label}
    </span>
  );
}

export function StatusIcon() { return null; }
