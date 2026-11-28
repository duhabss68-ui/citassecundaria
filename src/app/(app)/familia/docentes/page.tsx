import type { Metadata } from "next";
import Link from "next/link";
import { Contact, Star, CalendarPlus } from "lucide-react";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Avatar } from "@/components/app/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ChildTeacher } from "@/lib/types";
import { FamilyArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Docentes" };

export default async function GuardianDirectory() {
  await requireSession(["guardian"]);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_children_teachers");
  const rows = (data ?? []) as ChildTeacher[];
  const byStudent = new Map<string, ChildTeacher[]>();
  for (const r of rows) byStudent.set(r.student_id, [...(byStudent.get(r.student_id) ?? []), r]);

  return (
    <>
      <PageHeader tone="sky" art={<FamilyArt className="w-24" />} title="Docentes de mis hijos" description="Directorio de los docentes que atienden a tus hijos en el ciclo escolar vigente." />
      {rows.length === 0 ? (
        <EmptyState icon={Contact} title="Sin docentes por mostrar" description="Aparecerán cuando la escuela apruebe el vínculo con tus hijos." />
      ) : (
        <div className="space-y-8">
          {[...byStudent.values()].map((list) => (
            <section key={list[0].student_id}>
              <h2 className="mb-3 font-display text-[22px] font-semibold text-ink">{list[0].student_name} <span className="font-normal text-muted">· {list[0].group_label}</span></h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {list.map((t) => (
                  <Card key={t.teacher_id + t.subject_name} className="flex flex-col gap-4 p-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={t.teacher_name} src={publicStorageUrl("avatars", t.avatar_path)} size={48} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{t.teacher_name}</p>
                        <p className="flex items-center gap-1.5 text-sm text-muted"><span className="size-2 rounded-full" style={{ background: t.subject_color }} />{t.subject_name}</p>
                        {t.is_tutor && <p className="mt-0.5 flex items-center gap-1 text-xs font-extrabold text-ink [&_svg]:fill-sun"><Star className="size-3" /> Tutor(a) del grupo</p>}
                      </div>
                    </div>
                    {t.accepts_requests ? (
                      <Button asChild variant="secondary" block><Link href={`/familia/agendar?estudiante=${t.student_id}&docente=${t.teacher_id}`}><CalendarPlus /> Agendar cita</Link></Button>
                    ) : <p className="rounded-xl bg-ice py-2.5 text-center text-sm text-muted">No recibe solicitudes por ahora</p>}
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
