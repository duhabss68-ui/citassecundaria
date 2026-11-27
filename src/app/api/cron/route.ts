import type { NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchPendingDeliveries } from "@/lib/notifications/dispatcher";
import { serverEnv } from "@/lib/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest) {
  const secret = serverEnv().cronSecret;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  const a = Buffer.from(header), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Tareas programadas: recordatorios, expiración de solicitudes, despacho de
 * correos/WhatsApp y política de conservación. Protegida con CRON_SECRET
 * (Vercel Cron envía "Authorization: Bearer <CRON_SECRET>").
 *   GET /api/cron?task=all|reminders|expire|dispatch|retention
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) return Response.json({ error: "No autorizado" }, { status: 401 });
  const task = req.nextUrl.searchParams.get("task") ?? "all";
  const db = createAdminClient();
  const out: Record<string, unknown> = {};
  try {
    if (task === "all" || task === "expire") out.expired = (await db.rpc("expire_stale_requests")).data;
    if (task === "all" || task === "reminders") out.reminders = (await db.rpc("enqueue_due_reminders")).data;
    if (task === "all" || task === "dispatch") out.dispatch = await dispatchPendingDeliveries(200);
    if (task === "retention" || (task === "all" && new Date().getUTCDay() === 0)) out.retention = (await db.rpc("apply_retention_policy")).data;
    return Response.json({ ok: true, task, ...out });
  } catch (e) {
    console.error("[cron]", e);
    return Response.json({ ok: false, error: "Fallo en la tarea programada" }, { status: 500 });
  }
}
