import { rgb } from "pdf-lib";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, teacherName, groupLabel, type AppointmentRow } from "@/lib/queries";
import { STATUS_META, REASONS } from "@/lib/constants";
import { formatDayFull, formatRange, formatDate, formatTime } from "@/lib/datetime";
import { env } from "@/lib/env";
import { hexToRgb, newDoc, pdfResponse, qrPng, text, wrap } from "@/lib/pdf";

/** Comprobante de cita en PDF. La consulta respeta RLS: sólo las partes y la dirección lo obtienen. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Solicitud inválida", { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const { data } = await supabase.from("appointments").select(APPOINTMENT_SELECT).eq("id", id).maybeSingle();
  if (!data) return new Response("No encontrado", { status: 404 });
  const a = data as AppointmentRow;
  const { data: school } = await supabase.from("schools").select("name, primary_color, address, phone").eq("id", a.school_id).single();

  const { doc, regular, bold } = await newDoc(`Comprobante ${a.folio}`);
  const page = doc.addPage([420, 595]); // A5
  const brand = hexToRgb(school?.primary_color ?? "#1E4D3E");
  const muted = rgb(0.39, 0.45, 0.55);
  const W = 420;

  page.drawRectangle({ x: 0, y: 515, width: W, height: 80, color: brand });
  text(page, "Severo Conecta", 28, 562, bold, 16, rgb(1, 1, 1));
  wrap(page, school?.name ?? "", 28, 544, 260, regular, 9, 12, rgb(0.9, 0.93, 1));
  text(page, "COMPROBANTE DE CITA", 270, 562, bold, 9, rgb(1, 1, 1));
  text(page, a.folio, 270, 546, bold, 14, rgb(1, 1, 1));

  const status = STATUS_META[a.status];
  page.drawRectangle({ x: 28, y: 474, width: regular.widthOfTextAtSize(status.label, 10) + 20, height: 22, color: hexToRgb(status.calendar), opacity: 0.12, borderColor: hexToRgb(status.calendar), borderWidth: 0.8 });
  text(page, status.label, 38, 481, bold, 10, hexToRgb(status.calendar));

  let y = 440;
  const row = (label: string, value: string) => {
    text(page, label.toUpperCase(), 28, y, bold, 7.5, muted);
    y = wrap(page, value, 28, y - 14, 230, regular, 11, 14) - 8;
  };
  row("Docente", teacherName(a));
  row("Estudiante", `${a.student?.full_name ?? ""}${groupLabel(a) ? ` · ${groupLabel(a)}` : ""}`);
  row("Madre, padre o tutor", a.guardian?.full_name ?? "");
  row("Fecha", formatDayFull(a.starts_at));
  row("Hora", formatRange(a.starts_at, a.ends_at));
  row("Lugar de atención", a.location);
  row("Motivo", REASONS[a.reason_category].label);

  const qr = await doc.embedPng(await qrPng(`${env.siteUrl}/cita/${a.id}`));
  page.drawImage(qr, { x: 282, y: 300, width: 110, height: 110 });
  text(page, "Escanea para ver tu cita", 285, 288, regular, 7.5, muted);

  page.drawLine({ start: { x: 28, y: 110 }, end: { x: W - 28, y: 110 }, thickness: 0.6, color: rgb(0.89, 0.91, 0.94) });
  wrap(page, "Preséntate 5 minutos antes con identificación oficial. Si no puedes asistir, cancela desde la plataforma para liberar el horario. Este comprobante no sustituye la confirmación del docente cuando la cita está pendiente.", 28, 94, W - 56, regular, 8, 11, muted);
  text(page, `Emitido el ${formatDate(new Date())} a las ${formatTime(new Date())} h${school?.phone ? ` · Tel. ${school.phone}` : ""}`, 28, 30, regular, 7.5, muted);

  return pdfResponse(await doc.save(), `comprobante-${a.folio}.pdf`);
}
