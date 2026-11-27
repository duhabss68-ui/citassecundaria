import type { AppointmentStatus, ReasonCategory, CalendarEventKind, AppRole } from "./types";

export const STATUS_META: Record<AppointmentStatus, {
  label: string; short: string; tone: string; dot: string; calendar: string; description: string;
}> = {
  pending: {
    label: "Pendiente de confirmación", short: "Pendiente",
    tone: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500", calendar: "#D97706",
    description: "En espera de respuesta.",
  },
  confirmed: {
    label: "Confirmada", short: "Confirmada",
    tone: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500", calendar: "#059669",
    description: "La reunión está agendada.",
  },
  rescheduled: {
    label: "Reprogramada", short: "Reprogramada",
    tone: "bg-violet-50 text-violet-800 ring-violet-200", dot: "bg-violet-500", calendar: "#7C3AED",
    description: "Cambió de horario; falta la confirmación de la otra parte.",
  },
  cancelled: {
    label: "Cancelada", short: "Cancelada",
    tone: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400", calendar: "#94A3B8",
    description: "La reunión no se realizará.",
  },
  rejected: {
    label: "Rechazada", short: "Rechazada",
    tone: "bg-rose-50 text-rose-800 ring-rose-200", dot: "bg-rose-500", calendar: "#E11D48",
    description: "El docente no pudo aceptar la solicitud.",
  },
  attended: {
    label: "Atendida", short: "Atendida",
    tone: "bg-sky-50 text-sky-800 ring-sky-200", dot: "bg-sky-500", calendar: "#0284C7",
    description: "La reunión se realizó.",
  },
  no_show: {
    label: "Padre de familia no asistió", short: "No asistió",
    tone: "bg-orange-50 text-orange-800 ring-orange-200", dot: "bg-orange-500", calendar: "#EA580C",
    description: "La familia no se presentó.",
  },
};

export const ACTIVE_STATUSES: AppointmentStatus[] = ["pending", "confirmed", "rescheduled"];

export const REASONS: Record<ReasonCategory, { label: string; hint: string }> = {
  academic: { label: "Aprovechamiento académico", hint: "Desempeño, tareas, dudas sobre el aprendizaje" },
  behavior: { label: "Conducta y convivencia escolar", hint: "Comportamiento, relaciones con compañeros" },
  attendance: { label: "Asistencia y puntualidad", hint: "Faltas, retardos, justificantes" },
  activities: { label: "Actividades y proyectos", hint: "Proyectos, materiales, eventos" },
  grades: { label: "Evaluaciones y calificaciones", hint: "Exámenes, calificaciones, recuperación" },
  follow_up: { label: "Seguimiento de acuerdos", hint: "Revisar compromisos de reuniones anteriores" },
  guidance: { label: "Orientación educativa", hint: "Apoyo socioemocional, vocación, orientación" },
  other: { label: "Otros asuntos", hint: "Cualquier otro tema" },
};

export const CALENDAR_KIND: Record<CalendarEventKind, { label: string; tone: string }> = {
  holiday: { label: "Día festivo / vacaciones", tone: "bg-rose-50 text-rose-700 ring-rose-200" },
  suspension: { label: "Suspensión de labores", tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  activity: { label: "Actividad escolar", tone: "bg-sky-50 text-sky-700 ring-sky-200" },
};

export const WEEKDAYS = [
  { value: 1, label: "Lunes", short: "Lun" },
  { value: 2, label: "Martes", short: "Mar" },
  { value: 3, label: "Miércoles", short: "Mié" },
  { value: 4, label: "Jueves", short: "Jue" },
  { value: 5, label: "Viernes", short: "Vie" },
] as const;

export const RELATIONSHIPS = [
  { value: "madre", label: "Madre" },
  { value: "padre", label: "Padre" },
  { value: "tutor", label: "Tutor(a) legal" },
  { value: "abuela", label: "Abuela" },
  { value: "abuelo", label: "Abuelo" },
  { value: "otro", label: "Otro familiar responsable" },
] as const;

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Dirección", teacher: "Docente", guardian: "Familia",
};

export const ROLE_HOME: Record<AppRole, string> = {
  admin: "/admin", teacher: "/docente", guardian: "/familia",
};

export const SLOT_DURATIONS = [10, 15, 20, 30] as const;
