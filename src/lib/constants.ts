import type { AppointmentStatus, ReasonCategory, CalendarEventKind, AppRole } from "./types";

export const STATUS_META: Record<AppointmentStatus, {
  label: string; short: string; tone: string; dot: string; calendar: string; calendarText: string; description: string;
}> = {
  pending: {
    label: "Pendiente de confirmación", short: "Pendiente",
    tone: "bg-amber-soft text-amber", dot: "bg-amber", calendar: "#F3E3B5", calendarText: "#5C430A",
    description: "En espera de respuesta.",
  },
  confirmed: {
    label: "Confirmada", short: "Confirmada",
    tone: "bg-mint-soft text-mint-dark", dot: "bg-mint", calendar: "#2F7D4F", calendarText: "#FFFFFF",
    description: "La reunión está agendada.",
  },
  rescheduled: {
    label: "Reprogramada", short: "Reprogramada",
    tone: "bg-violet-soft text-accent", dot: "bg-accent", calendar: "#5A3E9E", calendarText: "#FFFFFF",
    description: "Cambió de horario; falta la confirmación de la otra parte.",
  },
  cancelled: {
    label: "Cancelada", short: "Cancelada",
    tone: "bg-mist text-muted", dot: "bg-[#8d9a93]", calendar: "#E4EAE6", calendarText: "#56635D",
    description: "La reunión no se realizará.",
  },
  rejected: {
    label: "Rechazada", short: "Rechazada",
    tone: "bg-rose-soft text-rose", dot: "bg-rose", calendar: "#A8342F", calendarText: "#FFFFFF",
    description: "El docente no pudo aceptar la solicitud.",
  },
  attended: {
    label: "Atendida", short: "Atendida",
    tone: "bg-brand-50 text-brand-800", dot: "bg-brand", calendar: "#1E4D3E", calendarText: "#FFFFFF",
    description: "La reunión se realizó.",
  },
  no_show: {
    label: "Padre de familia no asistió", short: "No asistió",
    tone: "bg-tangerine-soft text-tangerine", dot: "bg-tangerine", calendar: "#9A5A1C", calendarText: "#FFFFFF",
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
  holiday: { label: "Día festivo / vacaciones", tone: "bg-rose-soft text-rose" },
  suspension: { label: "Suspensión de labores", tone: "bg-amber-soft text-amber" },
  activity: { label: "Actividad escolar", tone: "bg-sky-soft text-ink" },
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
