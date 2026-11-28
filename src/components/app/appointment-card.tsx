import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "./status-badge";
import { Sello } from "./sello";
import { REASONS } from "@/lib/constants";
import { dateParts, formatRange } from "@/lib/datetime";
import { teacherName, type AppointmentRow } from "@/lib/queries";
import { cn } from "@/lib/utils";

/**
 * Cita como talón de papel: a la izquierda el talón con la fecha,
 * separado por una línea perforada; las confirmadas llevan sello.
 */
export function AppointmentCard({ a, href, perspective, highlight }: {
  a: AppointmentRow; href: string; perspective: "guardian" | "teacher" | "admin"; highlight?: string;
}) {
  const who = perspective === "guardian" ? teacherName(a) : a.guardian?.full_name ?? "Familia";
  const sub = perspective === "guardian" ? a.student?.full_name : `${a.student?.full_name ?? ""}${perspective === "admin" ? ` · ${teacherName(a)}` : ""}`;
  const dp = dateParts(a.starts_at);
  const stamped = a.status === "confirmed" || a.status === "attended";
  return (
    <Link href={href} className={cn("talon group transition-colors hover:border-brand-300", highlight && "border-accent/60")}>
      <span className="talon-stub text-center">
        <span className="text-[13px] font-semibold capitalize text-muted">{dp.weekday}</span>
        <span className="text-[30px] font-bold leading-none text-ink tabular">{dp.day}</span>
        <span className="text-[13px] font-semibold capitalize text-muted">{dp.month}</span>
      </span>
      <span className="relative flex min-w-0 items-center gap-3 p-4 pl-5">
        <span className="min-w-0 flex-1">
          {highlight && <span className="mb-1 block text-[14px] font-bold text-accent">{highlight}</span>}
          <span className="block truncate text-[18px] font-bold text-ink">{who}</span>
          <span className="block truncate text-[15px] text-muted">{sub} · {REASONS[a.reason_category].label}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-ink">
            <span className="tabular">{formatRange(a.starts_at, a.ends_at)}</span>
            <span className="text-muted">{a.location}</span>
            <StatusBadge status={a.status} short className={cn(stamped && "sm:hidden")} />
          </span>
        </span>
        {stamped && (
          <Sello size="sm" tone={a.status === "attended" ? "verde" : "violeta"} rotate={-6} className="hidden shrink-0 sm:inline-flex">
            {a.status === "attended" ? "Atendida" : "Confirmada"}
          </Sello>
        )}
        <ChevronRight className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}
