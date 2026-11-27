import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { deleteGroup, toggleSubject } from "../actions";
import { GroupForm, SubjectForm } from "./forms";

export const metadata: Metadata = { title: "Grados, grupos y asignaturas" };

export default async function CatalogPage() {
  await requireSession(["admin"]);
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id, name").eq("is_current", true).maybeSingle();
  const [{ data: grades }, { data: groups }, { data: subjects }, { data: counts }] = await Promise.all([
    supabase.from("grades").select("*").order("level"),
    supabase.from("groups").select("*").eq("cycle_id", cycle?.id ?? "").order("name"),
    supabase.from("subjects").select("*").order("name"),
    supabase.from("student_enrollments").select("group_id").eq("cycle_id", cycle?.id ?? ""),
  ]);
  const n = (gid: string) => (counts ?? []).filter((c) => c.group_id === gid).length;
  return (
    <>
      <PageHeader title="Grados, grupos y asignaturas" eyebrow={cycle ? `Ciclo ${cycle.name}` : undefined} description="Estructura académica del ciclo escolar vigente." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Grupos por grado</CardTitle><CardDescription>Los grupos pertenecen al ciclo vigente.</CardDescription></CardHeader>
          <CardContent className="space-y-5">
            {(grades ?? []).map((g) => (
              <div key={g.id}>
                <p className="mb-2 text-sm font-semibold">{g.name}</p>
                <div className="flex flex-wrap gap-2">
                  {(groups ?? []).filter((x) => x.grade_id === g.id).map((x) => (
                    <span key={x.id} className="inline-flex items-center gap-2 rounded-xl border border-border bg-white py-1 pl-3 pr-1 text-sm">
                      <span className="font-semibold">{g.level}° {x.name}</span><span className="text-xs text-muted">{x.shift} · {n(x.id)} alumnos</span>
                      <ActionButton variant="ghost" size="icon" className="size-7" action={deleteGroup.bind(null, x.id)} confirm="¿Eliminar el grupo?" aria-label="Eliminar"><Trash2 /></ActionButton>
                    </span>
                  ))}
                  {!(groups ?? []).some((x) => x.grade_id === g.id) && <span className="text-sm text-muted">Sin grupos</span>}
                </div>
              </div>
            ))}
            <GroupForm grades={(grades ?? []).map((g) => ({ id: g.id, name: g.name }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Asignaturas</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <ul className="grid gap-2 sm:grid-cols-2">
              {(subjects ?? []).map((s) => (
                <li key={s.id} className={`flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm ${s.is_active ? "" : "opacity-50"}`}>
                  <span className="size-3 rounded-full" style={{ background: s.color }} /><span className="flex-1">{s.name}</span>
                  <ActionButton variant="ghost" size="sm" action={toggleSubject.bind(null, s.id, !s.is_active)}>{s.is_active ? "Desactivar" : "Activar"}</ActionButton>
                </li>
              ))}
            </ul>
            <SubjectForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
