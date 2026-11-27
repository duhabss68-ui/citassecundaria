import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../../reportes/guard";

/** Plantilla oficial para capturar el horario docente en Excel. */
export async function GET() {
  const g = await guard(["teacher", "admin"]);
  if ("error" in g) return g.error;
  const { wb, ws } = styledSheet("Horario", [
    { header: "Día", key: "d", width: 12 }, { header: "Inicio", key: "s", width: 9 }, { header: "Fin", key: "e", width: 9 },
    { header: "Tipo", key: "k", width: 16 }, { header: "Grupo", key: "g", width: 8 }, { header: "Asignatura", key: "a", width: 26 }, { header: "Nota", key: "n", width: 24 },
  ]);
  const sample = [
    ["Lunes", "07:00", "14:00", "Jornada", "", "", "Entrada y salida"],
    ["Lunes", "07:00", "07:50", "Clase", "1A", "Matemáticas", ""],
    ["Lunes", "07:50", "08:40", "Clase", "2B", "Matemáticas", ""],
    ["Lunes", "10:00", "10:50", "Administrativa", "", "", "Planeación"],
  ];
  sample.forEach((r) => ws.addRow(r));
  for (let i = 2; i <= 200; i++) {
    ws.getCell(`A${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Lunes,Martes,Miércoles,Jueves,Viernes,Sábado"'] };
    ws.getCell(`D${i}`).dataValidation = { type: "list", allowBlank: true, formulae: ['"Clase,Administrativa,Jornada"'] };
  }
  const help = wb.addWorksheet("Instrucciones");
  help.getColumn(1).width = 100;
  [
    "Cómo llenar la plantilla",
    "• Una fila por bloque. Horas en formato 24 h (07:00, 13:30).",
    "• Tipo «Jornada»: tu hora de entrada y salida de ese día (opcional; si no la indicas se calcula con tus bloques).",
    "• Tipo «Clase»: horas frente a grupo. Grupo con grado y letra (1A, 2B) y la asignatura como aparece en el catálogo escolar.",
    "• Tipo «Administrativa»: guardias, planeación, academias u otras comisiones.",
    "• Los espacios libres se detectan automáticamente; después tú eliges cuáles habilitar para atender a familias.",
  ].forEach((t, i) => { const r = help.addRow([t]); if (i === 0) r.font = { bold: true, size: 14 }; });
  return xlsxResponse(await wb.xlsx.writeBuffer(), "plantilla_horario_docente.xlsx");
}
