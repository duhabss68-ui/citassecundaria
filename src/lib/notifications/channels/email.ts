import "server-only";
import { serverEnv, env } from "@/lib/env";
import type { NotificationChannel, OutgoingMessage, SendResult } from "./types";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function renderEmail(m: OutgoingMessage) {
  const url = m.link ? `${env.siteUrl}${m.link}` : env.siteUrl;
  const html = `<!doctype html><html lang="es"><body style="margin:0;background:#f5f7fb;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0">
      <tr><td style="background:#1e3a8a;padding:20px 28px;color:#fff;font-weight:700;font-size:16px">Severo Conecta</td></tr>
      <tr><td style="padding:28px">
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${escape(m.title)}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#334155">${escape(m.body)}</p>
        <a href="${escape(url)}" style="display:inline-block;background:#1e3a8a;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:12px">Abrir Severo Conecta</a>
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
