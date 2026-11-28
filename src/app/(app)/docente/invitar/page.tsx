import type { Metadata } from "next";
import { Send } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { InviteForm } from "./invite-form";
import { FamilyArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Invitar a una familia" };

export default async function InvitePage() {
  await requireSession(["teacher"]);
  const supabase = await createClient();
  // RLS: el docente sólo ve a los estudiantes de los grupos que atiende
  const { data } = await supabase.from("students")
    .select("id, full_name, enrollments:student_enrollments(group:groups(name, grade:grades(level), cycle:school_cycles(is_current)))")
    .eq("is_active", true).order("full_name");
  const students = (data ?? []).map((s) => {
    const enr = (s.enrollments as unknown as { group: { name: string; grade: { level: number } | null; cycle: { is_current: boolean } | null } | null }[])
      .find((e) => e.group?.cycle?.is_current);
    return { id: s.id as string, name: s.full_name as string, group: enr?.group ? `${enr.group.grade?.level}° ${enr.group.name}` : "" };
  }).filter((s) => s.group);

  return (
    <>
      <PageHeader tone="tangerine" art={<FamilyArt className="w-24" />} title="Invitar a una familia" description="Cita directamente a la madre, padre o tutor de un estudiante. La familia recibirá la invitación y deberá confirmarla." />
      {students.length === 0
        ? <EmptyState icon={Send} title="Sin estudiantes asignados" description="Registra los grupos que atiendes en tu perfil para poder invitar a sus familias." />
        : <InviteForm students={students} />}
    </>
  );
}
