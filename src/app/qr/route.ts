import type { NextRequest } from "next/server";
import QRCode from "qrcode";
import { env } from "@/lib/env";

/** Código QR público hacia la plataforma (carteles, circulares, juntas). */
export async function GET(req: NextRequest) {
  const url = `${env.siteUrl}/?source=qr`;
  if (req.nextUrl.searchParams.get("formato") === "png") {
    const png = await QRCode.toBuffer(url, { width: 1024, margin: 2, errorCorrectionLevel: "Q" });
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
  }
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "Q", color: { dark: "#0f172a", light: "#ffffff" } });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
