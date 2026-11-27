import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../guard";

/** Códigos de vinculación por grupo (confidencial: sólo dirección). */
export async function GET() {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const { data: cycle } = await g.supabase.from("school_cycles").select("id, name").eq("is_current", true).single();
  const { data } = await g.supabase.from("student_enrollments")
    .select("group:groups(name, grade:grades(level)), student:students(full_name, curp, is_active, code:student_link_codes(code))")
    .eq("cycle_id", cycle?.id ?? "");
  type R = { group: { name: string; grade: { level: number } } | null; student: { full_name: string; curp: string; is_active: boolean; code: { code: string } | null } | null };
  const rows = ((data ?? []) as unknown as R[]).filter((r) => r.student?.is_active)
    .map((r) => ({ group: `${r.group?.grade.level}° ${r.group?.name}`, name: r.student!.full_name, curp: r.student!.curp, code: r.student!.code?.code ?? "" }))
    .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const { wb, ws } = styledSheet("Códigos", [
    { header: "Grupo", key: "group", width: 8 }, { header: "Estudiante", key: "name", width: 36 }, { header: "CURP", key: "curp", width: 22 },
    { header: "Código de vinculación", key: "code", width: 22 }, { header: "Instrucciones", key: "help", width: 70 },
  ]);
  for (const r of rows) ws.addRow({ ...r, help: "Regístrate en Severo Conecta, entra a «Mis hijos» y captura la CURP y este código." });
  ws.getColumn("code").font = { name: "Consolas", bold: true, size: 12 };
  ws.headerFooter.oddHeader = `&LSevero Conecta · Ciclo ${cycle?.name ?? ""}&RCONFIDENCIAL`;
  return xlsxResponse(await wb.xlsx.writeBuffer(), `codigos_vinculacion_${cycle?.name ?? ""}.xlsx`);
}
