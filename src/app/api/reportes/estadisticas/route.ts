import type { NextRequest } from "next/server";
import { rgb } from "pdf-lib";
import { REASONS } from "@/lib/constants";
import { addDays, formatDate, schoolDate } from "@/lib/datetime";
import { hexToRgb, newDoc, pdfResponse, text, wrap } from "@/lib/pdf";
import type { ReasonCategory } from "@/lib/types";
import { guard } from "../guard";

/** Reporte institucional de participación familiar en PDF (carta). */
export async function GET(req: NextRequest) {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const sp = req.nextUrl.searchParams;
  const ok = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const from = ok(sp.get("desde")) ? sp.get("desde")! : addDays(schoolDate(), -90);
  const to = ok(sp.get("hasta")) ? sp.get("hasta")! : schoolDate();
  const { data: s, error } = await g.supabase.rpc("admin_stats", { p_from: from, p_to: to, p_grade: sp.get("grado") || null, p_group: sp.get("grupo") || null });
  if (error) return new Response("Error al generar el reporte", { status: 500 });
  const { data: school } = await g.supabase.from("schools").select("name, primary_color, cct").eq("id", g.profile.school_id).single();

  const { doc, regular, bold } = await newDoc("Reporte de participación familiar");
  const page = doc.addPage([612, 792]);
  const brand = hexToRgb(school?.primary_color ?? "#1B2A4A");
  const muted = rgb(0.39, 0.45, 0.55);
  const k = s.kpi;

  page.drawRectangle({ x: 0, y: 712, width: 612, height: 80, color: brand });
  text(page, "Reporte de participación familiar", 40, 752, bold, 18, rgb(1, 1, 1));
  text(page, `${school?.name ?? ""}${school?.cct ? ` · CCT ${school.cct}` : ""}`, 40, 734, regular, 10, rgb(0.9, 0.93, 1));
  text(page, `Periodo: ${formatDate(from + "T18:00:00Z")} al ${formatDate(to + "T18:00:00Z")}`, 40, 720, regular, 9, rgb(0.9, 0.93, 1));

  const tiles: [string, string][] = [
    ["Citas solicitadas", String(k.total)], ["Confirmadas", String(k.confirmed)], ["Atendidas", String(k.attended)],
    ["Asistencia", k.attendance_rate == null ? "—" : `${k.attendance_rate}%`], ["Canceladas", String(k.cancelled)],
    ["Inasistencias", String(k.no_show)], ["Familias participantes", String(k.families)], ["Estudiantes sin reuniones", `${k.students_without_meetings} de ${k.enrolled_students}`],
  ];
  tiles.forEach(([label, value], i) => {
    const x = 40 + (i % 4) * 134, y = 640 - Math.floor(i / 4) * 70;
    page.drawRectangle({ x, y, width: 124, height: 58, color: rgb(0.97, 0.98, 0.99), borderColor: rgb(0.89, 0.91, 0.94), borderWidth: 0.6 });
    text(page, value, x + 10, y + 28, bold, 16);
    text(page, label, x + 10, y + 12, regular, 8, muted);
  });

  let y = 540;
  text(page, "Motivos de atención", 40, y, bold, 12); y -= 20;
  const reasons = (s.by_reason ?? []) as { reason: ReasonCategory; total: number }[];
  const max = Math.max(1, ...reasons.map((r) => r.total));
  for (const r of reasons) {
    text(page, REASONS[r.reason].label, 40, y, regular, 9);
    page.drawRectangle({ x: 230, y: y - 2, width: Math.max(2, (r.total / max) * 280), height: 10, color: brand });
    text(page, String(r.total), 516, y, bold, 9);
    y -= 17;
  }
  if (!reasons.length) { text(page, "Sin citas en el periodo.", 40, y, regular, 9, muted); y -= 17; }

  y -= 14;
  text(page, "Participación por grupo", 40, y, bold, 12); y -= 18;
  text(page, "Grupo", 40, y, bold, 8, muted); text(page, "Estudiantes", 150, y, bold, 8, muted); text(page, "Con reunión", 260, y, bold, 8, muted);
  text(page, "% participación", 370, y, bold, 8, muted); text(page, "Citas", 500, y, bold, 8, muted); y -= 14;
  for (const gr of (s.by_group ?? []) as { label: string; students: number; students_with_meetings: number; appointments: number }[]) {
    if (y < 110) break;
    const pct = gr.students ? Math.round((gr.students_with_meetings / gr.students) * 100) : 0;
    text(page, gr.label, 40, y, regular, 9); text(page, String(gr.students), 150, y, regular, 9); text(page, String(gr.students_with_meetings), 260, y, regular, 9);
    text(page, `${pct}%`, 370, y, regular, 9); text(page, String(gr.appointments), 500, y, regular, 9);
    page.drawLine({ start: { x: 40, y: y - 5 }, end: { x: 572, y: y - 5 }, thickness: 0.3, color: rgb(0.89, 0.91, 0.94) });
    y -= 15;
  }

  wrap(page, "Nota de interpretación: la ausencia de citas registradas no significa necesariamente que exista falta de acompañamiento familiar. Las familias pueden participar por otros medios (reuniones generales, juntas, llamadas). Estos indicadores orientan la planeación institucional y no deben utilizarse para sancionar.", 40, 80, 532, regular, 8, 11, muted);
  text(page, `Generado el ${formatDate(new Date())} · Severo Conecta · Documento de uso interno`, 40, 30, regular, 7.5, muted);
  return pdfResponse(await doc.save(), `participacion_${from}_${to}.pdf`);
}
