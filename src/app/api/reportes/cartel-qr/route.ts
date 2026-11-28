import { rgb } from "pdf-lib";
import { env } from "@/lib/env";
import { hexToRgb, newDoc, pdfResponse, qrPng, text, wrap } from "@/lib/pdf";
import { guard } from "../guard";

/** Cartel imprimible (carta) con el QR de acceso a la plataforma. */
export async function GET() {
  const g = await guard(["admin"]);
  if ("error" in g) return g.error;
  const { data: school } = await g.supabase.from("schools").select("name, primary_color").eq("id", g.profile.school_id).single();
  const { doc, regular, bold } = await newDoc("Cartel Severo Conecta");
  const page = doc.addPage([612, 792]);
  const brand = hexToRgb(school?.primary_color ?? "#1F3B73");
  page.drawRectangle({ x: 0, y: 0, width: 612, height: 792, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 0, y: 612, width: 612, height: 180, color: brand });
  const center = (s: string, y: number, font = bold, size = 28, color = rgb(1, 1, 1)) => text(page, s, (612 - font.widthOfTextAtSize(s, size)) / 2, y, font, size, color);
  center("Severo Conecta", 720, bold, 40);
  center("Agenda citas con los docentes de tus hijos", 680, regular, 16);
  center(school?.name ?? "", 650, regular, 11, rgb(0.9, 0.93, 1));
  const qr = await doc.embedPng(await qrPng(`${env.siteUrl}/?source=cartel`));
  page.drawImage(qr, { x: 156, y: 270, width: 300, height: 300 });
  center("Escanea con la cámara de tu celular", 236, bold, 18, rgb(0.06, 0.09, 0.16));
  center(env.siteUrl.replace(/^https?:\/\//, ""), 212, regular, 13, brand);
  const steps = ["1. Escanea el QR del talón que te dio la escuela.", "2. Escribe tu nombre, tu celular y elige un NIP de 6 números.", "3. Elige maestro, día y hora. ¡Listo!"];
  let y = 160;
  for (const s of steps) { y = wrap(page, s, 120, y, 380, regular, 13, 20); }
  center("Puedes instalarla en tu celular como una aplicación, sin tiendas de apps.", 50, regular, 10, rgb(0.39, 0.45, 0.55));
  return pdfResponse(await doc.save(), "cartel-severo-conecta.pdf");
}
