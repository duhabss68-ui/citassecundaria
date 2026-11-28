"use client";
import { formatTime } from "@/lib/datetime";
import type { Slot } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TimeGrid({ slots, selected, onSelect }: { slots: Slot[]; selected: string | null; onSelect: (s: Slot) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Horarios disponibles">
      {slots.map((s) => {
        const active = s.starts_at === selected;
        return (
          <button key={s.starts_at} type="button" role="radio" aria-checked={active} onClick={() => onSelect(s)}
            className={cn(
              "h-13 rounded-full border-[2.5px] border-ink font-display text-[17px] font-semibold tabular-nums shadow-[0_3px_0_var(--ink)] transition-all animate-pop hover:-translate-y-0.5",
              active ? "bg-ink text-sun" : "bg-white text-ink hover:bg-sky-soft",
            )}>
            {formatTime(s.starts_at)}
          </button>
        );
      })}
    </div>
  );
}
