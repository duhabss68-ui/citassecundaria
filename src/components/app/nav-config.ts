import type { AppRole } from "@/lib/types";

export type IconName =
  | "home" | "calendarPlus" | "calendar" | "users" | "graduation" | "megaphone" | "inbox" | "clock"
  | "ban" | "history" | "chart" | "shield" | "settings" | "fileText" | "book" | "send" | "list" | "contact";

export interface NavItem { href: string; label: string; icon: IconName; mobile?: boolean; badge?: "requests" | "verifications" }

export const NAV: Record<AppRole, NavItem[]> = {
  guardian: [
    { href: "/familia", label: "Inicio", icon: "home", mobile: true },
    { href: "/familia/agendar", label: "Agendar cita", icon: "calendarPlus", mobile: true },
    { href: "/familia/citas", label: "Mis citas", icon: "calendar", mobile: true },
    { href: "/familia/hijos", label: "Mis hijos", icon: "graduation", mobile: true },
    { href: "/familia/docentes", label: "Docentes", icon: "contact" },
    { href: "/avisos", label: "Avisos", icon: "megaphone" },
  ],
  teacher: [
    { href: "/docente", label: "Hoy", icon: "home", mobile: true },
    { href: "/docente/solicitudes", label: "Solicitudes", icon: "inbox", mobile: true, badge: "requests" },
    { href: "/docente/agenda", label: "Agenda", icon: "calendar", mobile: true },
    { href: "/docente/horario", label: "Mi horario", icon: "clock", mobile: true },
    { href: "/docente/invitar", label: "Invitar a familia", icon: "send" },
    { href: "/docente/bloqueos", label: "Bloqueos", icon: "ban" },
    { href: "/docente/historial", label: "Historial y acuerdos", icon: "history" },
    { href: "/avisos", label: "Avisos", icon: "megaphone" },
  ],
  admin: [
    { href: "/admin", label: "Panel", icon: "chart", mobile: true },
    { href: "/admin/verificaciones", label: "Verificaciones", icon: "shield", mobile: true, badge: "verifications" },
    { href: "/admin/citas", label: "Citas", icon: "calendar", mobile: true },
    { href: "/admin/docentes", label: "Docentes", icon: "users", mobile: true },
    { href: "/admin/estudiantes", label: "Estudiantes", icon: "graduation" },
    { href: "/admin/catalogo", label: "Grados, grupos y materias", icon: "book" },
    { href: "/admin/calendario", label: "Calendario escolar", icon: "list" },
    { href: "/admin/avisos", label: "Avisos", icon: "megaphone" },
    { href: "/admin/reportes", label: "Reportes", icon: "fileText" },
    { href: "/admin/configuracion", label: "Configuración", icon: "settings" },
    { href: "/admin/bitacora", label: "Bitácora", icon: "history" },
  ],
};
