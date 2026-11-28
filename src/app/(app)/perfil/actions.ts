"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth";
import { fromDbError, fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { familyEmail, isWeakPin, pinPassword, verifyPin } from "@/lib/family-auth";

export async function updateProfile(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const { userId } = await requireSession();
  const p = z.object({
    full_name: z.string().trim().min(5, "Escribe tu nombre completo.").max(120).regex(/^[\p{L} .'-]+$/u, "Usa sólo letras."),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/, "Teléfono inválido.").or(z.literal("")),
    notify_email: z.boolean(), notify_whatsapp: z.boolean(),
  }).safeParse({ full_name: fd.get("full_name"), phone: fd.get("phone") ?? "", notify_email: fd.get("notify_email") === "on", notify_whatsapp: fd.get("notify_whatsapp") === "on" });
  if (!p.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(p.error.issues) };
  const supabase = await createClient();
  const [a, b] = await Promise.all([
    supabase.from("profiles").update({ full_name: p.data.full_name }).eq("id", userId),
    supabase.from("profile_private").update({ phone: p.data.phone || null, notify_email: p.data.notify_email, notify_whatsapp: p.data.notify_whatsapp && !!p.data.phone }).eq("id", userId),
  ]);
  if (a.error || b.error) return fromDbError(a.error ?? b.error);

  // Cuentas con NIP: el correo es sólo para avisos y se guarda desde el servidor.
  if (fd.has("contact_email")) {
    const raw = String(fd.get("contact_email") ?? "").trim().toLowerCase();
    if (raw && !z.string().email().safeParse(raw).success) return { ok: false, error: "Revisa el correo.", fieldErrors: { contact_email: "Escribe un correo válido o déjalo vacío." } };
    const admin = createAdminClient();
    const { data: priv } = await admin.from("profile_private").select("login_phone, email").eq("id", userId).single();
    if (priv?.login_phone) {
      const email = raw || familyEmail(priv.login_phone);
      await admin.from("profile_private").update({ email, notify_email: !!raw && p.data.notify_email }).eq("id", userId);
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Perfil actualizado." };
}

export async function uploadAvatar(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const { userId } = await requireSession();
  const file = fd.get("avatar");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "Selecciona una imagen." };
  if (file.size > 1024 * 1024) return { ok: false, error: "La imagen debe pesar menos de 1 MB." };
  const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as Record<string, string>)[file.type];
  if (!ext) return { ok: false, error: "Usa una imagen PNG, JPG o WEBP." };
  const supabase = await createClient();
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: "No fue posible subir la imagen." };
  const { data: prev } = await supabase.from("profiles").select("avatar_path").eq("id", userId).single();
  await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
  if (prev?.avatar_path) await supabase.storage.from("avatars").remove([prev.avatar_path]);
  revalidatePath("/", "layout");
  return { ok: true, message: "Fotografía actualizada." };
}

export async function removeAvatar(): Promise<ActionResult> {
  const { userId, profile } = await requireSession();
  const supabase = await createClient();
  if (profile.avatar_path) await supabase.storage.from("avatars").remove([profile.avatar_path]);
  await supabase.from("profiles").update({ avatar_path: null }).eq("id", userId);
  revalidatePath("/", "layout");
  return { ok: true, message: "Fotografía eliminada." };
}

export async function changePin(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const { userId } = await requireSession(["guardian"]);
  const current = String(fd.get("current_pin") ?? "");
  const pin = String(fd.get("pin") ?? "");
  const errors: Record<string, string> = {};
  if (!/^[0-9]{6}$/.test(current)) errors.current_pin = "Escribe tu NIP actual (6 números).";
  if (!/^[0-9]{6}$/.test(pin)) errors.pin = "El NIP son 6 números.";
  else if (isWeakPin(pin)) errors.pin = "Ese NIP es muy fácil de adivinar.";
  if (String(fd.get("pin_confirm") ?? "") !== pin) errors.pin_confirm = "Los NIP no coinciden.";
  if (Object.keys(errors).length) return { ok: false, error: "Revisa los datos.", fieldErrors: errors };

  const admin = createAdminClient();
  const { data: priv } = await admin.from("profile_private").select("login_phone").eq("id", userId).single();
  const phone = priv?.login_phone as string | null;
  if (!phone) return { ok: false, error: "Tu cuenta entra con correo y contraseña." };
  if (!(await verifyPin(phone, current))) return { ok: false, error: "El NIP actual no es correcto.", fieldErrors: { current_pin: "No es correcto." } };
  const { error } = await admin.auth.admin.updateUserById(userId, { password: pinPassword(phone, pin) });
  if (error) return { ok: false, error: "No fue posible cambiar el NIP." };
  return { ok: true, message: "Listo, tu NIP cambió." };
}
