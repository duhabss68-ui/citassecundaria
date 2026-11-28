import "server-only";
import { serverEnv, env } from "@/lib/env";
import type { NotificationChannel, OutgoingMessage, SendResult } from "./types";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(m: OutgoingMessage) {
  const url = m.link ? `${env.siteUrl}${m.link}` : env.siteUrl;
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#F3F9FF;font-family:Inter,Segoe UI,Arial,sans-serif;color:#1B2A4A">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0">
      <tr><td style="background:#FFD23F;padding:20px 28px;color:#1B2A4A;font-weight:800;font-size:18px;border-bottom:3px solid #1B2A4A">Severo Conecta</td></tr>
      <tr><td style="padding:28px">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${escape(m.title)}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#334155">${escape(m.body)}</p>
        <a href="${escape(url)}" style="display:inline-block;background:#1B2A4A;color:#fff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px;border:2.5px solid #1B2A4A;box-shadow:0 4px 0 #FFD23F">Abrir Severo Conecta</a>
      </td></tr>
      <tr><td style="padding:16px 28px;background:#f8fafc;font-size:12px;color:#64748b;line-height:1.5">
        Escuela Secundaria Francisco Severo Maldonado. Recibes este correo porque tienes una cuenta en Severo Conecta.
        Puedes desactivar los avisos por correo desde tu perfil.
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  const text = `${m.title}\n\n${m.body}\n\n${url}\n\n— Severo Conecta`;
  return { html, text };
}

/** Correo transaccional vía Resend (API HTTP; sin dependencias adicionales). */
export const emailChannel: NotificationChannel = {
  name: "email",
  isConfigured: () => Boolean(serverEnv().resendApiKey),
  async send(m): Promise<SendResult> {
    const { resendApiKey, emailFrom } = serverEnv();
    if (!resendApiKey) return { ok: true, skipped: true };
    const { html, text } = renderEmail(m);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: emailFrom, to: [m.to], subject: m.subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${(await res.text()).slice(0, 300)}` };
    const json = (await res.json()) as { id?: string };
    return { ok: true, providerId: json.id };
  },
};
