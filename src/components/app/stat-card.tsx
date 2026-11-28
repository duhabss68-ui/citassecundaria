import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Indicador: cifra grande y etiqueta en lenguaje llano. */
export function StatCard({ label, value, hint, className }: {
  label: string; value: React.ReactNode; icon?: LucideIcon; hint?: string; tone?: string; className?: string;
}) {
  return (
    <div className={cn("rounded-[10px] border border-line bg-surface p-4 sm:p-5", className)}>
      <p className="text-[15px] font-semibold text-muted">{label}</p>
      <p className="mt-1 text-[34px] font-bold leading-none text-ink tabular">{value}</p>
      {hint && <p className="mt-2 text-[13px] text-muted">{hint}</p>}
    </div>
  );
}
