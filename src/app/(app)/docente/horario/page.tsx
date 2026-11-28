import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import type { OfficeHour, ScheduleBlock, Teacher, Workday } from "@/lib/types";
import { ScheduleEditor } from "./schedule-editor";
import { ClockArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Mi horario" };

export default async function SchedulePage() {
  const { userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id, name").eq("is_current", true).maybeSingle();

  const [{ data: workdays }, { data: blocks }, { data: office }, { data: teacher }, { data: groups }, { data: subjects }] = await Promise.all([
    supabase.from("teacher_workdays").select("id, weekday, starts_at, ends_at").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
    supabase.from("teacher_schedule_blocks").select("id, weekday, starts_at, ends_at, kind, group_id, subject_id, label").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
    supabase.from("office_hours").select("id, weekday, starts_at, ends_at, location, is_active").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
    supabase.from("teachers").select("*").eq("id", userId).single<Teacher>(),
    supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycle?.id ?? "").order("name"),
    supabase.from("subjects").select("id, name, color").eq("is_active", true).order("name"),
  ]);

  let scheduleFileUrl: string | null = null;
  if (teacher?.schedule_file_path) {
    const { data } = await supabase.storage.from("schedules").createSignedUrl(teacher.schedule_file_path, 600);
    scheduleFileUrl = data?.signedUrl ?? null;
  }

  return (
    <>
      <PageHeader tone="mint" art={<ClockArt className="w-20" />} title="Mi horario" eyebrow={cycle ? `Ciclo ${cycle.name}` : undefined}
        description="Registra tu jornada, clases y horas administrativas. El sistema identifica tus horas libres; tú decides cuáles habilitar para atender a familias." />
      <ScheduleEditor
        workdays={(workdays ?? []) as Workday[]}
        blocks={(blocks ?? []) as ScheduleBlock[]}
        officeHours={(office ?? []) as OfficeHour[]}
        teacher={teacher!}
        groups={(groups ?? []).map((g) => ({ id: g.id as string, label: `${(g.grade as unknown as { level: number } | null)?.level ?? ""}° ${g.name}` }))}
        subjects={(subjects ?? []) as { id: string; name: string; color: string }[]}
        scheduleFileUrl={scheduleFileUrl}
        scheduleFileName={teacher?.schedule_file_path?.split("/").pop() ?? null}
      />
    </>
  );
}
