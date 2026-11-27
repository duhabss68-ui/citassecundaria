import type { Metadata } from "next";
import { History } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Card } from "@/components/ui/card";
import { formatDate, formatTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Bitácora" };
const ACTION = { insert: "Alta", update: "Modificación", delete: "Eliminación" } as Record<string, string>;
const ENTITY: Record<string, string> = {
  schools: "Institución", school_policies: "Políticas", school_cycles: "Ciclo escolar", profiles: "Cuenta", teachers: "Docente",
  subjects: "Asignatura", grades: "Grado", groups: "Grupo", students: "Estudiante", student_enrollments: "Inscripción",
  guardian_students: "Vínculo familiar", teacher_assignments: "Asignación docente", school_calendar_events: "Calendario", announcements: "Aviso",
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireSession(["admin"]);
  const page = Math.max(0, Number((await searchParams).p ?? 0) || 0);
  const supabase = await createClient();
  const { data } = await supabase.from("audit_log").select("id, action, entity, entity_id, created_at, actor:profiles(full_name)")
    .order("created_at", { ascending: false }).range(page * 100, page * 100 + 99);
  return (
    <>
      <PageHeader title="Bitácora de acciones administrativas" description="Registro inalterable de cambios realizados por la dirección y el sistema." />
      {(data ?? []).length === 0 ? <EmptyState icon={History} title="Sin registros" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-border text-left text-xs text-muted">{["Fecha", "Responsable", "Acción", "Registro"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">
              {data!.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 tabular-nums">{formatDate(r.created_at)} {formatTime(r.created_at)}</td>
                  <td className="p-3">{(r.actor as unknown as { full_name: string } | null)?.full_name ?? "Sistema"}</td>
                  <td className="p-3">{ACTION[r.action] ?? r.action}</td>
                  <td className="p-3">{ENTITY[r.entity] ?? r.entity} <span className="font-mono text-xs text-muted">{r.entity_id?.slice(0, 8)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <div className="mt-4 flex gap-2">
        {page > 0 && <a className="text-sm font-semibold text-brand" href={`?p=${page - 1}`}>← Más recientes</a>}
        {(data ?? []).length === 100 && <a className="ml-auto text-sm font-semibold text-brand" href={`?p=${page + 1}`}>Anteriores →</a>}
      </div>
    </>
  );
}
