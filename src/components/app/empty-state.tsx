import type { LucideIcon } from "lucide-react";
import { Conecti, Speech, type Mood } from "@/components/art/illustrations";
import { cn } from "@/lib/utils";

/** Estado vacío con la mascota Conecti y un mensaje amable. */
export function EmptyState({ title, description, action, className, mood = "feliz" }: {
  icon?: LucideIcon; title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string; mood?: Mood;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-[26px] border-[2.5px] border-dashed border-ink/40 bg-white/70 px-6 py-10 text-center animate-fade-in sm:flex-row sm:text-left", className)}>
      <Conecti mood={mood} className="size-24 shrink-0 animate-float sm:size-28" />
      <div className="mt-4 sm:ml-5 sm:mt-0">
        <Speech side="left" className="hidden sm:block">
          <span className="block text-[18px] font-semibold">{title}</span>
          {description && <span className="mt-1 block font-sans text-[15px] font-semibold text-ink/75">{description}</span>}
        </Speech>
        <div className="sm:hidden">
          <h3 className="font-display text-[20px] font-semibold text-ink">{title}</h3>
          {description && <p className="mt-1 text-[15px] text-muted">{description}</p>}
        </div>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}
