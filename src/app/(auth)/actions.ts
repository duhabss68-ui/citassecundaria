"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";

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
