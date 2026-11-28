import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Estado vacío: dice qué pasa y qué hacer a continuación. */
export function EmptyState({ icon: Icon, title, description, action, className }: {
  icon?: LucideIcon; title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string; mood?: string;
}) {
  return (
    <div className={cn("rounded-[10px] border border-dashed border-[#b9c6bf] bg-surface px-6 py-10 text-center", className)}>
      {Icon && <Icon className="mx-auto mb-3 size-8 text-brand-300" aria-hidden />}
      <h3 className="text-[19px] font-bold text-ink">{title}</h3>
      {description && <p className="mx-auto mt-1 max-w-[52ch] text-[16px] text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
