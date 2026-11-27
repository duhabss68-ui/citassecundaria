/** Tipos de dominio (espejo del esquema SQL en supabase/migrations). */
export type AppRole = "admin" | "teacher" | "guardian";
export type AccountStatus = "pending" | "active" | "suspended";
export type LinkStatus = "pending" | "approved" | "rejected" | "revoked";
export type BlockKind = "class" | "admin";
export type CalendarEventKind = "holiday" | "suspension" | "activity";
export type AppointmentStatus =
  | "pending" | "confirmed" | "rescheduled" | "cancelled" | "rejected" | "attended" | "no_show";
export type ReasonCategory =
  | "academic" | "behavior" | "attendance" | "activities" | "grades" | "follow_up" | "guidance" | "other";
export type NoteKind = "agreement" | "commitment" | "private";
export type Audience = "all" | "guardians" | "teachers";

export interface School {
  id: string; slug: string; name: string; short_name: string; cct: string | null;
  address: string | null; phone: string | null; email: string | null;
  logo_path: string | null; primary_color: string; accent_color: string; timezone: string;
}

export interface SchoolPolicies {
  school_id: string; min_notice_hours: number; max_advance_days: number;
  max_pending_per_guardian: number; max_requests_per_day: number; cancel_min_notice_hours: number;
  reminder_hours_before: number; allowed_durations: number[]; default_location: string;
  attention_guidelines: string; privacy_officer_contact: string | null; retention_months: number;
}

export interface Profile {
  id: string; school_id: string; role: AppRole; status: AccountStatus; full_name: string;
  avatar_path: string | null; privacy_accepted_at: string | null; created_at: string;
}

export interface Teacher {
  id: string; school_id: string; title: string; bio: string | null; default_location: string | null;
  slot_minutes: number; accepts_requests: boolean; schedule_file_path: string | null;
}

export interface Appointment {
  id: string; school_id: string; cycle_id: string; folio: string; teacher_id: string;
  guardian_id: string; student_id: string; group_id: string | null;
  starts_at: string; ends_at: string; status: AppointmentStatus; awaiting_role: AppRole | null;
  initiated_by: AppRole; reason_category: ReasonCategory; reason_text: string | null;
  location: string; last_message: string | null; cancel_reason: string | null;
  attendance_marked_at: string | null; created_at: string; updated_at: string;
}

export interface AppointmentEvent {
  id: number; appointment_id: string; actor_id: string | null; actor_role: AppRole | null;
  action: string; from_status: AppointmentStatus | null; to_status: AppointmentStatus | null;
  from_starts_at: string | null; to_starts_at: string | null; note: string | null; created_at: string;
}

export interface AppointmentNote {
  id: string; appointment_id: string; author_id: string; kind: NoteKind; body: string;
  shared_with_guardian: boolean; due_on: string | null; completed_at: string | null; created_at: string;
}

export interface ScheduleBlock {
  id: string; weekday: number; starts_at: string; ends_at: string; kind: BlockKind;
  group_id: string | null; subject_id: string | null; label: string | null;
}
export interface Workday { id: string; weekday: number; starts_at: string; ends_at: string }
export interface OfficeHour {
  id: string; weekday: number; starts_at: string; ends_at: string; location: string | null; is_active: boolean;
}

export interface Notification {
  id: string; kind: string; title: string; body: string; link: string | null;
  read_at: string | null; created_at: string; appointment_id: string | null;
}

export interface Slot { starts_at: string; ends_at: string; location: string }

export interface ChildTeacher {
  student_id: string; student_name: string; group_label: string; teacher_id: string;
  teacher_name: string; avatar_path: string | null; subject_name: string; subject_color: string;
  is_tutor: boolean; accepts_requests: boolean; slot_minutes: number;
}
