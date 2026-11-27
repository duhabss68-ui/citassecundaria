"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireSession } from "@/lib/auth";
import { fromDbError, fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";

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
