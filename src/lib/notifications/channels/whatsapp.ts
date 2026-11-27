import "server-only";
import { serverEnv } from "@/lib/env";
import type { NotificationChannel, SendResult } from "./types";

/**
 * WhatsApp Business Cloud API (Meta). Desactivado por defecto.
 * Requisitos para activarlo: número verificado, plantilla aprobada con dos
 * variables ({{1}} título, {{2}} mensaje) y WHATSAPP_ENABLED=true.
 * La plataforma funciona por completo sin este canal.
 */
export const whatsappChannel: NotificationChannel = {
  name: "whatsapp",
  isConfigured: () => {
    const w = serverEnv().whatsapp;
    return w.enabled && Boolean(w.phoneNumberId && w.accessToken);
  },
  async send(m): Promise<SendResult> {
    const w = serverEnv().whatsapp;
    if (!this.isConfigured()) return { ok: true, skipped: true };
    const to = m.to.replace(/[^0-9]/g, "");
    const res = await fetch(`https://graph.facebook.com/v21.0/${w.phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${w.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to.length === 10 ? `52${to}` : to,
        type: "template",
        template: {
          name: w.templateName,
          language: { code: "es_MX" },
          components: [{ type: "body", parameters: [{ type: "text", text: m.title }, { type: "text", text: m.body.slice(0, 900) }] }],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { ok: false, error: `WhatsApp ${res.status}: ${(await res.text()).slice(0, 300)}` };
    const json = (await res.json()) as { messages?: { id: string }[] };
    return { ok: true, providerId: json.messages?.[0]?.id };
  },
};
