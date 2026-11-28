"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientIp, familyEmail, isWeakPin, normalizePhone, pinPassword } from "@/lib/family-auth";

const email = z.string().trim().toLowerCase().email("Escribe un correo válido.");
const password = z.string()
  .min(8, "Usa al menos 8 caracteres.")
  .max(72, "Máximo 72 caracteres.")
  .regex(/[A-Za-zÁÉÍÓÚáéíóúÑñ]/, "Incluye al menos una letra.")
  .regex(/[0-9]/, "Incluye al menos un número.");

function safeNext(v: FormDataEntryValue | null) {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") ? s : "/inicio";
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : env.siteUrl;
}

export async function signIn(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ email, password: z.string().min(1, "Escribe tu contraseña.") })
    .safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed")
      return { ok: false, error: "Confirma tu correo: te enviamos un enlace al registrarte." };
    if (error.status === 429)
      return { ok: false, error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." };
    return { ok: false, error: "Correo o contraseña incorrectos." };
  }
  redirect(safeNext(fd.get("next")));
}

export async function signUp(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  // Campo trampa contra bots: los humanos no lo ven ni lo llenan.
  if (String(fd.get("website") ?? "") !== "") return { ok: true, message: "Revisa tu correo." };

  const schema = z.object({
    full_name: z.string().trim().min(5, "Escribe tu nombre completo.").max(120)
      .regex(/^[\p{L} .'-]+$/u, "Usa sólo letras y espacios."),
    email,
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Escribe un teléfono de 10 dígitos.").or(z.literal("")),
    password,
    privacy: z.literal("on", { message: "Debes aceptar el aviso de privacidad." }),
  });
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: "Revisa los datos marcados.", fieldErrors: fieldErrorsFromZod(parsed.error.issues) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/confirm?next=/familia/hijos`,
      data: {
        full_name: parsed.data.full_name,
        phone: parsed.data.phone || null,
        privacy_accepted: "true",
        school_slug: env.schoolSlug,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, error: "La contraseña es muy débil.", fieldErrors: { password: "Elige una contraseña más segura." } };
    if (error.status === 429) return { ok: false, error: "Demasiados intentos. Espera unos minutos." };
    // No revelar si el correo ya existe
    if (error.code !== "user_already_exists") return { ok: false, error: "No pudimos crear la cuenta. Inténtalo más tarde." };
  }
  if (data?.session) redirect("/familia/hijos");
  return { ok: true, message: "Te enviamos un correo para confirmar tu cuenta." };
}

export async function requestPasswordReset(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = email.safeParse(fd.get("email"));
  if (!parsed.success) return { ok: false, error: "Revisa el correo.", fieldErrors: { email: "Escribe un correo válido." } };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${await origin()}/auth/confirm?next=/restablecer`,
  });
  // Respuesta idéntica exista o no la cuenta (evita enumeración de usuarios)
  return { ok: true, message: "Si el correo está registrado, recibirás un enlace para restablecer tu contraseña." };
}

export async function updatePassword(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({ password, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { message: "Las contraseñas no coinciden.", path: ["confirm"] })
    .safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(parsed.error.issues) };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "El enlace expiró. Solicita uno nuevo." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.code === "same_password" ? "Usa una contraseña diferente a la anterior." : "No fue posible actualizar la contraseña." };
  return { ok: true, message: "Contraseña actualizada." };
}

export async function demoSignIn(role: "admin" | "teacher" | "guardian"): Promise<ActionResult> {
  if (!env.demoMode) return { ok: false, error: "El modo de demostración está desactivado." };
  const creds = {
    admin: "direccion@demo.severoconecta.mx",
    teacher: "docente@demo.severoconecta.mx",
    guardian: "familia@demo.severoconecta.mx",
  } as const;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: creds[role], password: "Demo2026!" });
  if (error) return { ok: false, error: "Ejecuta `npm run seed:demo` para crear los datos de demostración." };
  redirect("/inicio");
}

// ─── Familias: talón con QR + celular + NIP ─────────────────────────────

const CODE_FAILS_PER_HOUR = 10;
const PIN_FAILS = 5;
const PIN_WINDOW = "15 minutes";

const cleanCode = (v: unknown) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

type CodeInfo = { student_id: string; school_id: string; first_name: string; group: string | null; grade: number | null };

/** Valida el código del talón (limitado por IP para evitar adivinarlo). */
async function lookupCode(raw: unknown): Promise<{ info?: CodeInfo; error?: string }> {
  const code = cleanCode(raw);
  if (code.length !== 8) return { error: "El código tiene 8 letras y números. Revísalo en tu papel." };
  const admin = createAdminClient();
  const ip = await clientIp();
  const { data: fails } = await admin.rpc("access_failures", { p_kind: "code", p_key: ip, p_window: "1 hour" });
  if ((fails ?? 0) >= CODE_FAILS_PER_HOUR) return { error: "Demasiados intentos. Espera una hora o pide ayuda en la dirección." };
  const { data } = await admin.rpc("family_code_lookup", { p_code: code });
  await admin.rpc("access_log", { p_kind: "code", p_key: ip, p_success: !!data });
  if (!data) return { error: "Ese código no existe. Revisa que lo hayas copiado igual que en el papel de la escuela." };
  return { info: data as CodeInfo };
}

export async function checkFamilyCode(_: ActionResult<CodeInfo> | null, fd: FormData): Promise<ActionResult<CodeInfo>> {
  const r = await lookupCode(fd.get("code"));
  if (!r.info) return { ok: false, error: r.error!, fieldErrors: { code: r.error! } };
  return { ok: true, data: r.info };
}

export async function registerFamily(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (String(fd.get("website") ?? "") !== "") return { ok: false, error: "No pudimos crear la cuenta." };
  const errors: Record<string, string> = {};
  const fullName = String(fd.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  if (fullName.length < 5 || fullName.length > 120 || !/^[\p{L} .'-]+$/u.test(fullName)) errors.full_name = "Escribe tu nombre y apellidos.";
  const relationship = String(fd.get("relationship") ?? "");
  if (!["madre", "padre", "tutor", "abuela", "abuelo", "otro"].includes(relationship)) errors.relationship = "Elige quién eres del estudiante.";
  const phone = normalizePhone(fd.get("phone"));
  if (!phone) errors.phone = "Escribe tu celular a 10 números.";
  const pin = String(fd.get("pin") ?? "");
  if (!/^[0-9]{6}$/.test(pin)) errors.pin = "El NIP son 6 números.";
  else if (isWeakPin(pin)) errors.pin = "Ese NIP es muy fácil de adivinar. Elige otro.";
  if (String(fd.get("pin_confirm") ?? "") !== pin) errors.pin_confirm = "Los NIP no coinciden.";
  const emailRaw = String(fd.get("email") ?? "").trim().toLowerCase();
  if (emailRaw && !email.safeParse(emailRaw).success) errors.email = "Revisa el correo o déjalo vacío.";
  if (fd.get("privacy") !== "on") errors.privacy = "Debes aceptar el aviso de privacidad.";
  if (Object.keys(errors).length) return { ok: false, error: "Revisa los datos marcados.", fieldErrors: errors };

  const r = await lookupCode(fd.get("code"));
  if (!r.info) return { ok: false, error: r.error! };

  const admin = createAdminClient();
  const { data: taken } = await admin.from("profile_private").select("id").eq("login_phone", phone!).maybeSingle();
  if (taken) {
    return { ok: false, code: "phone_taken", error: "Ese celular ya tiene cuenta. Entra con tu NIP y agrega a tu hijo desde «Mis hijos»." };
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email: familyEmail(phone!),
    password: pinPassword(phone!, pin),
    email_confirm: true,
    user_metadata: { full_name: fullName, phone: phone!, privacy_accepted: "true", school_slug: env.schoolSlug },
    app_metadata: { role: "guardian", school_id: r.info.school_id },
  });
  if (error || !created.user) {
    console.error("[registerFamily]", error?.code, error?.message);
    return { ok: false, error: error?.code === "email_exists" ? "Ese celular ya tiene cuenta. Entra con tu NIP." : "No pudimos crear la cuenta. Inténtalo de nuevo." };
  }
  const { error: actErr } = await admin.rpc("family_activate", {
    p_user: created.user.id, p_student: r.info.student_id, p_relationship: relationship, p_phone: phone!, p_email: emailRaw,
  });
  if (actErr) {
    console.error("[registerFamily] activate", actErr);
    await admin.auth.admin.deleteUser(created.user.id);
    return { ok: false, error: "No pudimos crear la cuenta. Inténtalo de nuevo." };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: familyEmail(phone!), password: pinPassword(phone!, pin) });
  redirect("/familia?bienvenida=1");
}

export async function signInFamily(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const phone = normalizePhone(fd.get("phone"));
  const pin = String(fd.get("pin") ?? "");
  const errors: Record<string, string> = {};
  if (!phone) errors.phone = "Escribe tu celular a 10 números.";
  if (!/^[0-9]{6}$/.test(pin)) errors.pin = "El NIP son 6 números.";
  if (Object.keys(errors).length) return { ok: false, error: "Revisa los datos.", fieldErrors: errors };

  const admin = createAdminClient();
  const ip = await clientIp();
  const [{ data: byPhone }, { data: byIp }] = await Promise.all([
    admin.rpc("access_failures", { p_kind: "pin", p_key: phone!, p_window: PIN_WINDOW }),
    admin.rpc("access_failures", { p_kind: "pin_ip", p_key: ip, p_window: PIN_WINDOW }),
  ]);
  if ((byPhone ?? 0) >= PIN_FAILS || (byIp ?? 0) >= PIN_FAILS * 6) {
    return { ok: false, error: "Por seguridad, espera 15 minutos antes de intentar otra vez. Si olvidaste tu NIP, la dirección te da uno nuevo." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: familyEmail(phone!), password: pinPassword(phone!, pin) });
  await Promise.all([
    admin.rpc("access_log", { p_kind: "pin", p_key: phone!, p_success: !error }),
    admin.rpc("access_log", { p_kind: "pin_ip", p_key: ip, p_success: !error }),
  ]);
  if (error) {
    if (error.status === 429) return { ok: false, error: "Demasiados intentos. Espera unos minutos." };
    const left = PIN_FAILS - 1 - (byPhone ?? 0);
    return { ok: false, error: left > 0 ? `Celular o NIP incorrectos. Te quedan ${left} intento${left === 1 ? "" : "s"}.` : "Celular o NIP incorrectos. Espera 15 minutos para intentar de nuevo." };
  }
  redirect(safeNext(fd.get("next")));
}
