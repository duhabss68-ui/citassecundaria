"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, schoolDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const DOW = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Calendario mensual accesible: sólo habilita días con espacios disponibles. */
export function DateGrid({ available, selected, onSelect, maxDays }: {
  available: Map<string, unknown[]>; selected: string | null; onSelect: (d: string) => void; maxDays: number;
}) {
  const today = schoolDate();
  const last = addDays(today, maxDays);
  const firstAvailable = [...available.keys()].sort()[0];
  const [cursor, setCursor] = useState(() => (selected ?? firstAvailable ?? today).slice(0, 7));

  const cells = useMemo(() => {
    const [y, m] = cursor.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const offset = (first.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const out: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(`${cursor}-${String(d).padStart(2, "0")}`);
    return out;
  }, [cursor]);

  const shift = (delta: number) => {
    const [y, m] = cursor.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCursor(d.toISOString().slice(0, 7));
  };
  const [cy, cm] = cursor.split("-").map(Number);
  const canPrev = cursor > today.slice(0, 7);
  const canNext = cursor < last.slice(0, 7);

  return (
    <div className="sticker notebook p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} className="grid size-11 place-items-center rounded-full border-2 border-ink bg-white shadow-[0_3px_0_var(--ink)] hover:bg-sky-soft disabled:opacity-30" aria-label="Mes anterior">
          <ChevronLeft className="size-5" />
        </button>
        <p className="rounded-full border-2 border-ink bg-sun px-4 py-1 font-display text-[18px] font-semibold text-ink shadow-[0_3px_0_var(--ink)]" aria-live="polite">{MONTHS[cm - 1]} {cy}</p>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} className="grid size-11 place-items-center rounded-full border-2 border-ink bg-white shadow-[0_3px_0_var(--ink)] hover:bg-sky-soft disabled:opacity-30" aria-label="Mes siguiente">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Fechas disponibles">
        {DOW.map((d, i) => <div key={i} className="pb-1 font-display text-sm font-semibold text-ink/70" aria-hidden>{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />;
          const count = available.get(d)?.length ?? 0;
          const enabled = count > 0;
          const isSel = d === selected;
          return (
            <button
              key={d} type="button" disabled={!enabled} onClick={() => onSelect(d)}
              aria-pressed={isSel} aria-label={`${Number(d.slice(8))} de ${MONTHS[cm - 1]}${enabled ? `, ${count} horarios` : ", sin horarios"}`}
              className={cn(
                "relative flex aspect-square flex-col items-center justify-center rounded-2xl font-display text-[17px] font-semibold transition-all",
                enabled ? "border-2 border-ink text-ink shadow-[0_2px_0_var(--ink)] hover:-translate-y-0.5" : "text-ink/30",
                enabled && !isSel && "bg-white",
                isSel && "bg-ink text-sun",
                d === today && !enabled && "underline decoration-rose decoration-[3px] underline-offset-4",
              )}
            >
              {Number(d.slice(8))}
              {enabled && <span className={cn("absolute bottom-1 size-1.5 rounded-full", isSel ? "bg-sun" : "bg-mint")} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
