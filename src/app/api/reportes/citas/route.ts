import type { NextRequest } from "next/server";
import { APPOINTMENT_SELECT, teacherName, groupLabel, type AppointmentRow } from "@/lib/queries";
import { STATUS_META, REASONS } from "@/lib/constants";
import { addDays, formatDate, formatTime, schoolDate, schoolDateTimeToIso } from "@/lib/datetime";
import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../guard";

export async function GET(req: NextRequest) {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const sp = req.nextUrl.searchParams;
  const ok = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const from = ok(sp.get("desde")) ? sp.get("desde")! : addDays(schoolDate(), -30);
  const to = ok(sp.get("hasta")) ? sp.get("hasta")! : addDays(schoolDate(), 30);

  let q = g.supabase.from("appointments").select(APPOINTMENT_SELECT)
    .gte("starts_at", schoolDateTimeToIso(from, "00:00")).lt("starts_at", schoolDateTimeToIso(addDays(to, 1), "00:00")).order("starts_at").limit(10000);
  if (sp.get("grupo")) q = q.eq("group_id", sp.get("grupo")!);
  const { data, error } = await q;
  if (error) return new Response("Error al generar el reporte", { status: 500 });

  const { wb, ws } = styledSheet("Citas", [
    { header: "Folio", key: "folio", width: 14 }, { header: "Fecha", key: "date", width: 12 }, { header: "Hora", key: "time", width: 8 },
    { header: "Docente", key: "teacher", width: 30 }, { header: "Estudiante", key: "student", width: 30 }, { header: "Grupo", key: "group", width: 8 },
    { header: "Madre, padre o tutor", key: "guardian", width: 30 }, { header: "Motivo", key: "reason", width: 30 },
    { header: "Estado", key: "status", width: 26 }, { header: "Origen", key: "origin", width: 12 }, { header: "Lugar", key: "location", width: 28 },
  ]);
  for (const a of (data ?? []) as AppointmentRow[]) {
    ws.addRow({
      folio: a.folio, date: formatDate(a.starts_at), time: formatTime(a.starts_at), teacher: teacherName(a),
      student: a.student?.full_name, group: groupLabel(a), guardian: a.guardian?.full_name, reason: REASONS[a.reason_category].label,
      status: STATUS_META[a.status].label, origin: a.initiated_by === "teacher" ? "Invitación" : "Solicitud", location: a.location,
    });
  }
  return xlsxResponse(await wb.xlsx.writeBuffer(), `citas_${from}_${to}.xlsx`);
}
