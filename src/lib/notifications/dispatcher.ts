import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailChannel } from "./channels/email";
import { whatsappChannel } from "./channels/whatsapp";
import type { NotificationChannel } from "./channels/types";

const CHANNELS: Record<string, NotificationChannel> = { email: emailChannel, whatsapp: whatsappChannel };
const MAX_ATTEMPTS = 5;

interface DeliveryRow {
  id: string; channel: "email" | "whatsapp"; recipient: string; attempts: number;
  notification: { title: string; body: string; link: string | null } | null;
}

/**
 * Procesa la bandeja de salida (notification_deliveries). Idempotente y
 * seguro ante ejecuciones simultáneas: cada entrega se "reclama" cambiando
 * su estado a `sending` sólo si seguía en cola.
 */
export async function dispatchPendingDeliveries(limit = 50) {
  const db = createAdminClient();
  const { data: rows, error } = await db
    .from("notification_deliveries")
    .select("id, channel, recipient, attempts, notification:notifications(title, body, link)")
    .in("status", ["queued", "failed"])
    .lte("next_attempt_at", new Date().toISOString())
    .lt("attempts", MAX_ATTEMPTS)
    .order("created_at")
    .limit(limit)
    .returns<DeliveryRow[]>();
  if (error) throw error;

  const summary = { sent: 0, failed: 0, skipped: 0 };
  for (const row of rows ?? []) {
    const { data: claimed } = await db.from("notification_deliveries")
      .update({ status: "sending", attempts: row.attempts + 1 })
      .eq("id", row.id).in("status", ["queued", "failed"]).select("id");
    if (!claimed?.length || !row.notification) continue;

    const channel = CHANNELS[row.channel];
    const result = channel
      ? await channel.send({
          to: row.recipient,
          subject: `${row.notification.title} · Severo Conecta`,
          title: row.notification.title,
          body: row.notification.body,
          link: row.notification.link,
        }).catch((e: unknown) => ({ ok: false as const, error: String(e) }))
      : { ok: true as const, skipped: true };

    if (result.ok) {
      const skipped = "skipped" in result && result.skipped;
      await db.from("notification_deliveries").update({
        status: skipped ? "skipped" : "sent",
        sent_at: skipped ? null : new Date().toISOString(),
        provider_id: "providerId" in result ? result.providerId ?? null : null,
        last_error: skipped ? "Canal no configurado" : null,
      }).eq("id", row.id);
      if (skipped) summary.skipped++; else summary.sent++;
    } else {
      // Reintento con espera exponencial: 2, 4, 8, 16 minutos
      const backoff = 2 ** (row.attempts + 1) * 60_000;
      await db.from("notification_deliveries").update({
        status: "failed",
        last_error: "error" in result ? result.error?.slice(0, 500) : "Error desconocido",
        next_attempt_at: new Date(Date.now() + backoff).toISOString(),
      }).eq("id", row.id);
      summary.failed++;
    }
  }
  return summary;
}

/** Ejecuta el despacho sin bloquear la respuesta al usuario. */
export async function dispatchSoon() {
  try {
    await dispatchPendingDeliveries(20);
  } catch (e) {
    console.error("[notificaciones] despacho fallido", e);
  }
}
