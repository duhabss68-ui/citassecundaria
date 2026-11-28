import "server-only";
import { createHmac, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { env, serverEnv } from "@/lib/env";

/**
 * Acceso de familias con celular + NIP.
 *
 * Supabase Auth necesita un correo y una contraseña, así que:
 *  · el correo es sintético (dominio .invalid, nunca recibe mensajes);
 *  · la contraseña real es un HMAC del NIP con la llave service_role, que
 *    sólo vive en el servidor. Así, aunque el NIP tenga 6 dígitos, nadie
 *    puede adivinarlo atacando Auth directamente: cada intento pasa por
 *    nuestro límite (5 fallos por celular cada 15 minutos).
 *  Si se rota la llave service_role, la dirección debe asignar NIP nuevos.
 */
export const FAMILY_EMAIL_DOMAIN = "familia.severoconecta.invalid";

export const isFamilyEmail = (email: string | null | undefined) =>
  !!email && email.toLowerCase().endsWith(`@${FAMILY_EMAIL_DOMAIN}`);

/** Deja sólo los 10 dígitos del celular mexicano (quita +52, 044, espacios). */
export function normalizePhone(raw: unknown): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("52")) d = d.slice(2);
  if (d.length === 13 && d.startsWith("521")) d = d.slice(3);
  if (d.length === 13 && (d.startsWith("044") || d.startsWith("045"))) d = d.slice(3);
  return /^[0-9]{10}$/.test(d) ? d : null;
}

export const familyEmail = (phone: string) => `${phone}@${FAMILY_EMAIL_DOMAIN}`;

export function pinPassword(phone: string, pin: string) {
  return createHmac("sha256", serverEnv().serviceRoleKey).update(`sc-pin:v1:${phone}:${pin}`).digest("base64url");
}

/** NIP de 6 dígitos que no sea demasiado obvio. */
export function isWeakPin(pin: string) {
  if (!/^[0-9]{6}$/.test(pin)) return true;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  return ["123456", "654321", "012345", "543210", "121212", "112233", "123123"].includes(pin);
}

export function randomPin() {
  let pin = "";
  do { pin = String(randomInt(0, 1_000_000)).padStart(6, "0"); } while (isWeakPin(pin));
  return pin;
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

/** Verifica un NIP sin tocar las cookies de la sesión actual. */
export async function verifyPin(phone: string, pin: string) {
  const c = createPlainClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: familyEmail(phone), password: pinPassword(phone, pin) });
  if (!error) await c.auth.signOut({ scope: "local" });
  return !error;
}
