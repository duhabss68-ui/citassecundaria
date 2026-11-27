import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../guard";

export async function GET() {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const { wb, ws } = styledSheet("Estudiantes", [
    { header: "Nombre", key: "n", width: 36 }, { header: "CURP", key: "c", width: 22 }, { header: "Grado", key: "g", width: 8 },
    { header: "Grupo", key: "gr", width: 8 }, { header: "Matrícula", key: "m", width: 14 },
  ]);
  ws.addRow({ n: "Ejemplo Pérez López", c: "PELE120304HDFRPJA1", g: 1, gr: "A", m: "2026-0001" });
  return xlsxResponse(await wb.xlsx.writeBuffer(), "plantilla_estudiantes.xlsx");
}
