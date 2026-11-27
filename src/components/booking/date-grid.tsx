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
    <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 disabled:opacity-30" aria-label="Mes anterior">
          <ChevronLeft className="size-5" />
        </button>
        <p className="font-semibold" aria-live="polite">{MONTHS[cm - 1]} {cy}</p>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 disabled:opacity-30" aria-label="Mes siguiente">
          <ChevronRight className="size-5" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label="Fechas disponibles">
        {DOW.map((d, i) => <div key={i} className="pb-1 text-xs font-semibold text-muted" aria-hidden>{d}</div>)}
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
                "relative flex aspect-square flex-col items-center justify-center rounded-xl text-[15px] font-medium transition-all",
                enabled ? "text-foreground hover:bg-brand-50 hover:text-brand-700" : "text-slate-300",
                enabled && !isSel && "bg-brand-50/50",
                isSel && "bg-brand text-white shadow-md shadow-brand/30 hover:bg-brand hover:text-white",
                d === today && !isSel && "ring-1 ring-inset ring-brand-300",
              )}
            >
              {Number(d.slice(8))}
              {enabled && <span className={cn("absolute bottom-1.5 size-1 rounded-full", isSel ? "bg-white" : "bg-brand")} aria-hidden />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
