import Link from "next/link";
import { ChevronRight, MapPin, Clock } from "lucide-react";
import { StatusBadge } from "./status-badge";
import { Avatar } from "./avatar";
import { REASONS } from "@/lib/constants";
import { dateParts, formatRange } from "@/lib/datetime";
import { teacherName, type AppointmentRow } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Tarjeta de cita: vista de familia (muestra docente) o de docente (muestra familia). */
export function AppointmentCard({ a, href, perspective, highlight }: {
  a: AppointmentRow; href: string; perspective: "guardian" | "teacher" | "admin"; highlight?: string;
}) {
  const who = perspective === "guardian" ? teacherName(a) : a.guardian?.full_name ?? "Familia";
  const sub = perspective === "guardian" ? a.student?.full_name : `${a.student?.full_name ?? ""}${perspective === "admin" ? ` · ${teacherName(a)}` : ""}`;
  const dp = dateParts(a.starts_at);
  return (
    <Link href={href}
      className={cn("sticker sticker-hover group relative flex items-center gap-4 p-4",
        highlight && "border-rose")}>
      {highlight && <span className="chip-tilt absolute -top-3 right-4 bg-rose text-white">{highlight}</span>}
      <div className="w-16 shrink-0 overflow-hidden rounded-2xl border-[2.5px] border-ink bg-white text-center shadow-[0_3px_0_var(--ink)]">
        <span className="block bg-rose py-0.5 font-display text-[12px] font-semibold uppercase text-white">{dp.weekday}</span>
        <span className="block font-display text-[26px] font-bold leading-tight text-ink">{dp.day}</span>
        <span className="block pb-1 text-[11px] font-extrabold uppercase text-ink/70">{dp.month}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-display text-[18px] font-semibold text-ink">{who}</p>
          <StatusBadge status={a.status} short />
        </div>
        <p className="truncate text-[15px] font-semibold text-ink/70">{sub} · {REASONS[a.reason_category].label}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[14px] font-bold text-ink/80">
          <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{formatRange(a.starts_at, a.ends_at)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{a.location}</span>
        </p>
      </div>
      <Avatar name={who} size={36} className="hidden sm:inline-grid" />
      <ChevronRight className="size-6 shrink-0 text-ink transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
