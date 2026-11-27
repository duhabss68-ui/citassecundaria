import type { Appointment } from "./types";

/** Selección estándar de una cita con sus relaciones (respetando RLS). */
export const APPOINTMENT_SELECT = `
  *,
  teacher:teachers(title, profile:profiles(full_name, avatar_path)),
  student:students(full_name),
  guardian:profiles!appointments_guardian_id_fkey(full_name),
  group:groups(name, grade:grades(level))
`;

export interface AppointmentRow extends Appointment {
  teacher: { title: string; profile: { full_name: string; avatar_path: string | null } | null } | null;
  student: { full_name: string } | null;
  guardian: { full_name: string } | null;
  group: { name: string; grade: { level: number } | null } | null;
}

export const teacherName = (a: AppointmentRow) =>
  a.teacher ? `${a.teacher.title} ${a.teacher.profile?.full_name ?? ""}`.trim() : "Docente";
export const groupLabel = (a: AppointmentRow) => (a.group ? `${a.group.grade?.level ?? ""}° ${a.group.name}` : "");
