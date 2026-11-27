import { APPOINTMENT_SELECT, groupLabel, type AppointmentRow } from "@/lib/queries";
import { STATUS_META, REASONS } from "@/lib/constants";
import { addDays, formatDate, formatTime, schoolDate } from "@/lib/datetime";
import { styledSheet } from "@/lib/xlsx";
import { xlsxResponse } from "@/lib/pdf";
import { guard } from "../guard";

/** Agenda del docente (90 días atrás a 90 adelante) en Excel. */
export async function GET() {
  const g = await guard(["teacher"]);
  if ("error" in g) return g.error;
  const today = schoolDate();
  const { data } = await g.supabase.from("appointments").select(APPOINTMENT_SELECT).eq("teacher_id", g.profile.id)
    .gte("starts_at", addDays(today, -90)).lte("starts_at", addDays(today, 90)).order("starts_at");
  const { wb, ws } = styledSheet("Mi agenda", [
    { header: "Fecha", key: "date", width: 12 }, { header: "Inicio", key: "start", width: 8 }, { header: "Fin", key: "end", width: 8 },
    { header: "Familia", key: "guardian", width: 30 }, { header: "Estudiante", key: "student", width: 30 }, { header: "Grupo", key: "group", width: 8 },
    { header: "Motivo", key: "reason", width: 30 }, { header: "Estado", key: "status", width: 26 }, { header: "Lugar", key: "location", width: 24 }, { header: "Folio", key: "folio", width: 14 },
  ]);
  for (const a of (data ?? []) as AppointmentRow[]) ws.addRow({
    date: formatDate(a.starts_at), start: formatTime(a.starts_at), end: formatTime(a.ends_at), guardian: a.guardian?.full_name,
    student: a.student?.full_name, group: groupLabel(a), reason: REASONS[a.reason_category].label, status: STATUS_META[a.status].label, location: a.location, folio: a.folio,
  });
  return xlsxResponse(await wb.xlsx.writeBuffer(), `agenda_${today}.xlsx`);
}
