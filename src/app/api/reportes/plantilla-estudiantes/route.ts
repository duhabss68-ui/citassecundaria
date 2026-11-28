import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../guard";

export async function GET() {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const { wb, ws } = styledSheet("Estudiantes", [
    { header: "Nombre", key: "n", width: 36 }, { header: "Grado", key: "g", width: 8 },
    { header: "Grupo", key: "gr", width: 8 }, { header: "Matrícula (opcional)", key: "m", width: 20 },
  ]);
  ws.addRow({ n: "Ejemplo Pérez López", g: 1, gr: "A", m: "2026-0001" });
  return xlsxResponse(await wb.xlsx.writeBuffer(), "plantilla_estudiantes.xlsx");
}
