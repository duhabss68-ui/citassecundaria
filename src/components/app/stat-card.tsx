import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  brand: "bg-sky-soft", emerald: "bg-mint-soft", amber: "bg-sun-soft", rose: "bg-rose-soft",
  sky: "bg-sky-soft", violet: "bg-tangerine-soft", slate: "bg-mist",
} as const;
const ICON_TONES = {
  brand: "bg-sky", emerald: "bg-mint", amber: "bg-sun", rose: "bg-rose-light",
  sky: "bg-sky-light", violet: "bg-tangerine", slate: "bg-white",
} as const;

/** Indicador tipo sticker: número grande en Fredoka, fondo pastel del tipo. */
export function StatCard({ label, value, icon: Icon, hint, tone = "brand", className }: {
  label: string; value: React.ReactNode; icon: LucideIcon; hint?: string;
  tone?: keyof typeof TONES; className?: string;
}) {
  return (
    <div className={cn("rounded-[22px] border-[2.5px] border-ink p-4 shadow-[0_5px_0_var(--ink)] sm:p-5", TONES[tone], className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[14px] font-extrabold leading-tight text-ink/80">{label}</p>
        <span className={cn("grid size-10 shrink-0 -rotate-6 place-items-center rounded-xl border-2 border-ink text-ink shadow-[0_3px_0_var(--ink)]", ICON_TONES[tone])}>
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
      <p className="mt-2 font-display text-[38px] font-bold leading-none tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-1.5 text-xs font-bold text-ink/65">{hint}</p>}
    </div>
  );
}
