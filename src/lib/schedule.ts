import { toMinutes, fromMinutes } from "./datetime";
import type { ScheduleBlock, Workday, OfficeHour } from "./types";

export interface Interval { start: number; end: number } // minutos desde 00:00

const toInterval = (s: string, e: string): Interval => ({ start: toMinutes(s), end: toMinutes(e) });

/** Une intervalos que se tocan o empalman. */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

/** Resta `busy` de `base`. */
export function subtractIntervals(base: Interval, busy: Interval[]): Interval[] {
  let pieces: Interval[] = [base];
  for (const b of mergeIntervals(busy)) {
    pieces = pieces.flatMap((p) => {
      if (b.end <= p.start || b.start >= p.end) return [p];
      const out: Interval[] = [];
      if (b.start > p.start) out.push({ start: p.start, end: b.start });
      if (b.end < p.end) out.push({ start: b.end, end: p.end });
      return out;
    });
  }
  return pieces.filter((p) => p.end - p.start > 0);
}

/**
 * Identifica automáticamente las horas libres de cada día:
 * jornada laboral − (clases + horas administrativas).
 */
export function freeWindows(workdays: Workday[], blocks: ScheduleBlock[], minMinutes = 10) {
  const result = new Map<number, Interval[]>();
  for (const w of workdays) {
    const busy = blocks.filter((b) => b.weekday === w.weekday).map((b) => toInterval(b.starts_at, b.ends_at));
    result.set(
      w.weekday,
      subtractIntervals(toInterval(w.starts_at, w.ends_at), busy).filter((i) => i.end - i.start >= minMinutes),
    );
  }
  return result;
}

export type OfficeHourIssue = "outside_workday" | "overlaps_block" | "overlaps_office_hour" | "too_short" | null;

/** Validación en cliente (espejo del trigger SQL) para retroalimentación inmediata. */
export function validateOfficeHour(
  candidate: { weekday: number; starts_at: string; ends_at: string; id?: string },
  workdays: Workday[], blocks: ScheduleBlock[], officeHours: OfficeHour[],
): OfficeHourIssue {
  const c = toInterval(candidate.starts_at, candidate.ends_at);
  if (c.end - c.start < 10) return "too_short";
  const w = workdays.find((x) => x.weekday === candidate.weekday);
  if (!w || toMinutes(w.starts_at) > c.start || toMinutes(w.ends_at) < c.end) return "outside_workday";
  const overlaps = (s: string, e: string) => toMinutes(s) < c.end && toMinutes(e) > c.start;
  if (blocks.some((b) => b.weekday === candidate.weekday && overlaps(b.starts_at, b.ends_at))) return "overlaps_block";
  if (officeHours.some((o) => o.id !== candidate.id && o.is_active && o.weekday === candidate.weekday && overlaps(o.starts_at, o.ends_at)))
    return "overlaps_office_hour";
  return null;
}

export const OFFICE_HOUR_MESSAGES: Record<Exclude<OfficeHourIssue, null>, string> = {
  outside_workday: "Debe estar dentro de tu jornada laboral.",
  overlaps_block: "Se empalma con una clase u hora administrativa.",
  overlaps_office_hour: "Ya tienes un horario de atención en esa franja.",
  too_short: "Debe durar al menos 10 minutos.",
};

/** Número de citas que caben en un intervalo. */
export const slotsIn = (i: Interval, minutes: number) => Math.floor((i.end - i.start) / minutes);

export const intervalLabel = (i: Interval) => `${fromMinutes(i.start)}–${fromMinutes(i.end)}`;
