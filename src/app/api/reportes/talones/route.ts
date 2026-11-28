import { rgb } from "pdf-lib";
import { env } from "@/lib/env";
import { hexToRgb, newDoc, pdfResponse, qrPng, text, wrap } from "@/lib/pdf";
import { guard } from "../guard";

/**
 * Talones de acceso para familias (carta, 8 por hoja, con líneas de corte).
 * Cada talón trae el QR que abre el registro con el código ya escrito.
 * CONFIDENCIAL: quien tiene el talón puede vincularse con el estudiante.
 */
export async function GET(req: Request) {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const grupo = new URL(req.url).searchParams.get("grupo");
  const { data: school } = await g.supabase.from("schools").select("name, short_name, primary_color").eq("id", g.profile.school_id).single();
  const { data: cycle } = await g.supabase.from("school_cycles").select("id, name").eq("is_current", true).single();
  let q = g.supabase.from("student_enrollments")
    .select("group_id, group:groups(name, grade:grades(level)), student:students(full_name, is_active, code:student_link_codes(code))")
    .eq("cycle_id", cycle?.id ?? "");
  if (grupo && /^[0-9a-f-]{36}$/i.test(grupo)) q = q.eq("group_id", grupo);
  const { data } = await q;
  type R = { group: { name: string; grade: { level: number } } | null; student: { full_name: string; is_active: boolean; code: { code: string } | null } | null };
  const rows = ((data ?? []) as unknown as R[])
    .filter((r) => r.student?.is_active && r.student.code?.code)
    .map((r) => ({ group: `${r.group?.grade.level}° ${r.group?.name}`, name: r.student!.full_name, code: r.student!.code!.code }))
    .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));

  const { doc, regular, bold } = await newDoc("Talones de acceso · Severo Conecta");
  const brand = hexToRgb(school?.primary_color ?? "#1F3B73");
  const ink = rgb(0.09, 0.13, 0.18);
  const muted = rgb(0.36, 0.4, 0.47);
  const W = 612, H = 792, M = 18, cols = 2, rowsPer = 4;
  const sw = (W - M * 2) / cols, sh = (H - M * 2) / rowsPer;
  const site = env.siteUrl.replace(/^https?:\/\//, "");

  if (!rows.length) {
    const page = doc.addPage([W, H]);
    text(page, "No hay estudiantes activos con código en este grupo.", 60, 700, bold, 14, ink);
  }
  for (let i = 0; i < rows.length; i++) {
    if (i % (cols * rowsPer) === 0) {
      const page = doc.addPage([W, H]);
      // Líneas de corte
      const dash = { dashArray: [4, 4], color: rgb(0.7, 0.73, 0.78), thickness: 0.6 };
      for (let c = 0; c <= cols; c++) page.drawLine({ start: { x: M + c * sw, y: M }, end: { x: M + c * sw, y: H - M }, ...dash });
      for (let r = 0; r <= rowsPer; r++) page.drawLine({ start: { x: M, y: M + r * sh }, end: { x: W - M, y: M + r * sh }, ...dash });
    }
    const page = doc.getPages()[doc.getPageCount() - 1];
    const s = rows[i];
    const k = i % (cols * rowsPer);
    const x = M + (k % cols) * sw + 12;
    const top = H - M - Math.floor(k / cols) * sh - 12;

    page.drawRectangle({ x: x - 12 + 0.6, y: top - 22, width: sw - 1.2, height: 22 + 11.4, color: brand });
    text(page, "Severo Conecta", x, top - 14, bold, 11, rgb(1, 1, 1));
    const sn = school?.short_name ?? "";
    text(page, sn, x + sw - 24 - regular.widthOfTextAtSize(sn, 8), top - 13, regular, 8, rgb(0.88, 0.92, 1));

    const qr = await doc.embedPng(await qrPng(`${env.siteUrl}/registro?c=${s.code}`));
    const qs = 104;
    page.drawImage(qr, { x, y: top - 32 - qs, width: qs, height: qs });

    const tx = x + qs + 10, tw = sw - qs - 34;
    text(page, "Acceso para la familia de", tx, top - 40, regular, 8, muted);
    let y = wrap(page, s.name, tx, top - 52, tw, bold, 10.5, 12.5, ink);
    text(page, s.group, tx, y, regular, 9, muted);
    text(page, "Código", tx, y - 17, regular, 8, muted);
    text(page, `${s.code.slice(0, 4)} ${s.code.slice(4)}`, tx, y - 34, bold, 17, ink);

    const steps = ["1. Escanea el QR con la cámara del celular.", "2. Escribe tu nombre, tu celular y un NIP de 6 números.", "3. Después entras sólo con tu celular y tu NIP."];
    let sy = top - 32 - qs - 12;
    for (const st of steps) sy = wrap(page, st, x, sy, sw - 24, regular, 7.5, 9.5, ink);
    text(page, `Sin cámara: entra a ${site}/registro`, x, sy - 1, regular, 7, muted);
  }
  return pdfResponse(await doc.save(), `talones_${cycle?.name ?? ""}${grupo ? "_grupo" : ""}.pdf`);
}
