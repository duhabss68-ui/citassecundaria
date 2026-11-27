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
              "h-12 rounded-xl border text-[15px] font-semibold tabular-nums transition-all animate-pop",
              active ? "border-brand bg-brand text-white shadow-md shadow-brand/25" : "border-border bg-surface hover:border-brand-300 hover:bg-brand-50",
            )}>
            {formatTime(s.starts_at)}
          </button>
        );
      })}
    </div>
  );
}
