import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, KeyRound, RefreshCw, Info, FileSpreadsheet, Printer } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { regenerateLinkCode, setStudentActive } from "../actions";
import { StudentDialog, ImportStudents } from "./student-forms";

export const metadata: Metadata = { title: "Estudiantes" };

export default async function StudentsAdmin({ searchParams }: { searchParams: Promise<{ q?: string; grupo?: string; sin_reunion?: string }> }) {
  await requireSession(["admin"]);
  const { q, grupo, sin_reunion } = await searchParams;
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();
  const { data: groups } = await supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycle?.id ?? "").order("name");
  const groupOpts = (groups ?? []).map((g) => ({ id: g.id as string, label: `${(g.grade as unknown as { level: number })?.level}° ${g.name}` })).sort((a, b) => a.label.localeCompare(b.label));

  if (sin_reunion) {
    const { data } = await supabase.rpc("admin_students_without_meetings", { p_group: grupo || null });
    const rows = (data ?? []) as { student_id: string; full_name: string; group_label: string; verified_guardians: number }[];
    return (
      <>
        <PageHeader back={{ href: "/admin", label: "Panel" }} title="Estudiantes cuyas familias no han registrado reuniones" description={`${rows.length} estudiantes en el ciclo vigente.`} />
        <p className="mb-5 flex gap-2.5 rounded-2xl bg-sky-soft p-4 text-sm text-ink border border-line"><Info className="mt-0.5 size-4 shrink-0" />
          La ausencia de citas registradas no significa necesariamente falta de acompañamiento familiar. Úsalo para identificar familias a las que conviene invitar, no para sancionar.</p>
        <Card className="divide-y divide-mist">
          {rows.map((r) => (
            <div key={r.student_id} className="flex items-center justify-between gap-3 p-3.5 text-sm">
              <span className="font-medium">{r.full_name}</span>
              <span className="text-muted">{r.group_label} · {r.verified_guardians ? `${r.verified_guardians} tutor(es) en la plataforma` : "sin tutores registrados"}</span>
            </div>
          ))}
        </Card>
      </>
    );
  }

  let query = supabase.from("students")
    .select("id, full_name, enrollment_code, is_active, code:student_link_codes(code), enrollments:student_enrollments!inner(group_id, cycle_id), guardians:guardian_students(status)")
    .eq("enrollments.cycle_id", cycle?.id ?? "").order("full_name").limit(300);
  if (grupo) query = query.eq("enrollments.group_id", grupo);
  if (q) query = query.or(`full_name.ilike.%${q.replace(/[%,()]/g, "")}%,enrollment_code.ilike.%${q.replace(/[%,()]/g, "")}%`);
  const { data } = await query;
  type Row = { id: string; full_name: string; enrollment_code: string | null; is_active: boolean; code: { code: string } | null; enrollments: { group_id: string }[]; guardians: { status: string }[] };
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader title="Estudiantes" description="Matrícula del ciclo vigente. Imprime un talón por estudiante y entrégalo en mano a su familia: con él entran por primera vez."
        actions={<>
          <Button asChild><a href={`/api/reportes/talones${grupo ? `?grupo=${grupo}` : ""}`} target="_blank" rel="noopener"><Printer /> Imprimir talones con QR</a></Button>
          <Button asChild variant="outline"><a href="/api/reportes/codigos"><FileSpreadsheet /> Códigos (Excel)</a></Button>
          <ImportStudents />
          <StudentDialog groups={groupOpts} />
        </>} />
      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_auto]">
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre o matrícula" aria-label="Buscar" className="h-11" />
        <Select name="grupo" defaultValue={grupo ?? ""} aria-label="Grupo" className="h-11"><option value="">Todos los grupos</option>{groupOpts.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {rows.length === 0 ? <EmptyState icon={GraduationCap} title="Sin estudiantes" description="Regístralos uno por uno o importa la lista desde Excel." /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted">
              <th className="p-3 font-medium">Estudiante</th><th className="p-3 font-medium">Grupo</th><th className="p-3 font-medium">Código de vinculación</th>
              <th className="p-3 font-medium">Tutores</th><th className="p-3 font-medium sr-only">Acciones</th></tr></thead>
            <tbody className="divide-y divide-mist">
              {rows.map((s) => {
                const approved = s.guardians.filter((g) => g.status === "approved").length;
                const pending = s.guardians.filter((g) => g.status === "pending").length;
                return (
                  <tr key={s.id} className={s.is_active ? "" : "opacity-50"}>
                    <td className="p-3"><p className="font-medium">{s.full_name}</p>{s.enrollment_code && <p className="text-xs text-muted">Matrícula {s.enrollment_code}</p>}</td>
                    <td className="p-3">{groupOpts.find((g) => g.id === s.enrollments[0]?.group_id)?.label}</td>
                    <td className="p-3"><span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-soft px-2 py-1 font-mono text-xs font-semibold tracking-widest"><KeyRound className="size-3 text-muted" />{s.code?.code ?? "—"}</span></td>
                    <td className="p-3">{approved ? `${approved} registrado${approved === 1 ? "" : "s"}` : "Nadie aún"}{pending ? <Link href="/admin/verificaciones" className="ml-1 text-ink underline">· {pending} por revisar</Link> : ""}</td>
                    <td className="p-3">
                      <div className="flex justify-end gap-1">
                        <StudentDialog groups={groupOpts} student={{ id: s.id, full_name: s.full_name, enrollment_code: s.enrollment_code, group_id: s.enrollments[0]?.group_id }} />
                        <ActionButton variant="ghost" size="icon" action={regenerateLinkCode.bind(null, s.id)} confirm="Se generará un código nuevo y el anterior dejará de funcionar. ¿Continuar?" aria-label="Regenerar código" title="Regenerar código"><RefreshCw /></ActionButton>
                        <ActionButton variant="ghost" size="sm" action={setStudentActive.bind(null, s.id, !s.is_active)} confirm={s.is_active ? "¿Dar de baja al estudiante?" : undefined}>{s.is_active ? "Baja" : "Reactivar"}</ActionButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
