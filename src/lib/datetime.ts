/**
 * Formato de fechas en la zona horaria de la escuela, independiente de la
 * zona del dispositivo (una familia de viaje ve siempre la hora escolar).
 */
export const SCHOOL_TZ = "America/Mexico_City";
const LOCALE = "es-MX";

const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: SCHOOL_TZ, ...opts });

const timeF = fmt({ hour: "2-digit", minute: "2-digit", hour12: false });
const dayLongF = fmt({ weekday: "long", day: "numeric", month: "long" });
const dayFullF = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const dayShortF = fmt({ weekday: "short", day: "numeric", month: "short" });
const dateF = fmt({ day: "2-digit", month: "2-digit", year: "numeric" });
const monthF = fmt({ month: "long", year: "numeric" });
const isoDateF = new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatTime = (d: string | Date) => timeF.format(new Date(d));
export const formatDayLong = (d: string | Date) => cap(dayLongF.format(new Date(d)));
export const formatDayFull = (d: string | Date) => cap(dayFullF.format(new Date(d)));
export const formatDayShort = (d: string | Date) => cap(dayShortF.format(new Date(d)).replace(/\./g, ""));
export const formatDate = (d: string | Date) => dateF.format(new Date(d));
export const formatMonth = (d: string | Date) => cap(monthF.format(new Date(d)));
export const formatRange = (s: string | Date, e: string | Date) => `${formatTime(s)} – ${formatTime(e)} h`;
export const formatDateTime = (d: string | Date) => `${formatDayLong(d)}, ${formatTime(d)} h`;

/** Fecha (YYYY-MM-DD) en la zona escolar. */
export const schoolDate = (d: string | Date = new Date()) => isoDateF.format(new Date(d));

/** Convierte fecha + hora locales de la escuela a ISO UTC (México no usa horario de verano desde 2022). */
export function schoolDateTimeToIso(date: string, time: string): string {
  // America/Mexico_City = UTC-6 todo el año. Se calcula el desfase real por robustez.
  const guess = new Date(`${date}T${time}:00Z`);
  const tzParts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }).formatToParts(guess);
  const get = (t: string) => Number(tzParts.find((p) => p.type === t)?.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
  const offset = asLocal - guess.getTime();
  return new Date(guess.getTime() - offset).toISOString();
}

/** Partes de fecha para mostrar en «calendarito»: { weekday: "mar", day: "1", month: "dic" }. */
export function dateParts(d: string | Date) {
  const parts = new Intl.DateTimeFormat(LOCALE, { timeZone: SCHOOL_TZ, weekday: "short", day: "numeric", month: "short" }).formatToParts(new Date(d));
  const get = (t: string) => (parts.find((p) => p.type === t)?.value ?? "").replace(/\./g, "");
  return { weekday: get("weekday"), day: get("day"), month: get("month") };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function relativeFromNow(d: string | Date): string {
  const diff = (new Date(d).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return "hace un momento";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 604800) return rtf.format(Math.round(diff / 86400), "day");
  return formatDate(d);
}

/** "07:30:00" → "07:30" */
export const hhmm = (t: string) => t.slice(0, 5);
export const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
