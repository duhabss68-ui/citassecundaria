import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Sustituye caracteres fuera de WinAnsi (las fuentes estándar de PDF no los incluyen). */
export const safe = (s: string) => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E -ÿ–—•·…€]/g, "");

export async function newDoc(title: string) {
  const doc = await PDFDocument.create();
  doc.setTitle(title); doc.setAuthor("Severo Conecta"); doc.setLanguage("es-MX"); doc.setCreator("Severo Conecta");
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  return { doc, regular, bold };
}

export function text(page: PDFPage, s: string, x: number, y: number, font: PDFFont, size: number, color = rgb(0.06, 0.09, 0.16)) {
  page.drawText(safe(s), { x, y, size, font, color });
}

/** Ajusta texto a un ancho dado; devuelve la coordenada y final. */
export function wrap(page: PDFPage, s: string, x: number, y: number, width: number, font: PDFFont, size: number, lineHeight = size * 1.4, color?: RGB) {
  const words = safe(s).split(/\s+/);
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > width && line) { text(page, line, x, y, font, size, color); y -= lineHeight; line = w; }
    else line = test;
  }
  if (line) { text(page, line, x, y, font, size, color); y -= lineHeight; }
  return y;
}

export async function qrPng(data: string) {
  return QRCode.toBuffer(data, { type: "png", margin: 1, width: 360, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } });
}

export function pdfResponse(bytes: Uint8Array, filename: string, inline = true) {
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export function xlsxResponse(buffer: ArrayBuffer | Buffer, filename: string) {
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
