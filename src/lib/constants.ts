import type { AppointmentStatus, ReasonCategory, CalendarEventKind, AppRole } from "./types";

export const STATUS_META: Record<AppointmentStatus, {
  label: string; short: string; tone: string; dot: string; calendar: string; calendarText: string; description: string;
}> = {
  pending: {
    label: "Pendiente de confirmación", short: "Pendiente",
    tone: "bg-sun-soft text-ink", dot: "bg-sun", calendar: "#FFD23F", calendarText: "#1B2A4A",
    description: "En espera de respuesta.",
  },
  confirmed: {
    label: "Confirmada", short: "Confirmada",
    tone: "bg-mint-soft text-ink", dot: "bg-mint", calendar: "#22C29A", calendarText: "#1B2A4A",
    description: "La reunión está agendada.",
  },
  rescheduled: {
    label: "Reprogramada", short: "Reprogramada",
    tone: "bg-sky-soft text-ink", dot: "bg-sky", calendar: "#1FB2EE", calendarText: "#1B2A4A",
    description: "Cambió de horario; falta la confirmación de la otra parte.",
  },
  cancelled: {
    label: "Cancelada", short: "Cancelada",
    tone: "bg-mist text-ink", dot: "bg-[#8a97ae]", calendar: "#D9E6F2", calendarText: "#1B2A4A",
    description: "La reunión no se realizará.",
  },
  rejected: {
    label: "Rechazada", short: "Rechazada",
    tone: "bg-rose-soft text-ink", dot: "bg-rose", calendar: "#F04E7E", calendarText: "#1B2A4A",
    description: "El docente no pudo aceptar la solicitud.",
  },
  attended: {
    label: "Atendida", short: "Atendida",
    tone: "bg-ink text-white", dot: "bg-ink", calendar: "#1B2A4A", calendarText: "#FFFFFF",
    description: "La reunión se realizó.",
  },
  no_show: {
    label: "Padre de familia no asistió", short: "No asistió",
    tone: "bg-tangerine-soft text-ink", dot: "bg-tangerine", calendar: "#FF8A3D", calendarText: "#1B2A4A",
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
  holiday: { label: "Día festivo / vacaciones", tone: "bg-rose-soft text-ink" },
  suspension: { label: "Suspensión de labores", tone: "bg-sun-soft text-ink" },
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
