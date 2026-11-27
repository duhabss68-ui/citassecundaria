import Link from "next/link";
import { ChevronRight, MapPin, Clock } from "lucide-react";
import { StatusBadge } from "./status-badge";
import { Avatar } from "./avatar";
import { REASONS } from "@/lib/constants";
import { formatDayShort, formatRange } from "@/lib/datetime";
import { teacherName, type AppointmentRow } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Tarjeta de cita: vista de familia (muestra docente) o de docente (muestra familia). */
export function AppointmentCard({ a, href, perspective, highlight }: {
  a: AppointmentRow; href: string; perspective: "guardian" | "teacher" | "admin"; highlight?: string;
}) {
  const who = perspective === "guardian" ? teacherName(a) : a.guardian?.full_name ?? "Familia";
  const sub = perspective === "guardian" ? a.student?.full_name : `${a.student?.full_name ?? ""}${perspective === "admin" ? ` · ${teacherName(a)}` : ""}`;
  const start = new Date(a.starts_at);
  return (
    <Link href={href}
      className={cn("group flex items-center gap-4 rounded-2xl border border-border/70 bg-surface p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift",
        highlight && "border-l-4 border-l-accent")}>
      <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-brand-50 py-2 text-center text-brand-700">
        <span className="text-[11px] font-semibold uppercase">{formatDayShort(start).split(" ")[0]}</span>
        <span className="text-xl font-bold leading-none">{formatDayShort(start).split(" ")[1]}</span>
        <span className="text-[11px] font-medium">{formatDayShort(start).split(" ")[2]}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold">{who}</p>
          <StatusBadge status={a.status} short />
        </div>
        <p className="truncate text-sm text-muted">{sub} · {REASONS[a.reason_category].label}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{formatRange(a.starts_at, a.ends_at)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{a.location}</span>
        </p>
        {highlight && <p className="mt-1.5 text-xs font-semibold text-accent-700">{highlight}</p>}
      </div>
      <Avatar name={who} size={36} className="hidden sm:inline-grid" />
      <ChevronRight className="size-5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
