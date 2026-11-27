"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export async function loadGuardians(studentId: string) {
  if (!z.string().uuid().safeParse(studentId).success) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("student_guardians", { p_student: studentId });
  return (data ?? []) as { guardian_id: string; full_name: string; relationship: string }[];
}
