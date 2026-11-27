"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fromDbError, fieldErrorsFromZod, type ActionResult } from "@/lib/action-result";
import { CURP_REGEX } from "@/lib/utils";

export async function requestLink(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  const parsed = z.object({
    curp: z.string().trim().toUpperCase().regex(CURP_REGEX, "La CURP debe tener 18 caracteres válidos."),
    code: z.string().transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "")).pipe(z.string().length(8, "El código tiene 8 caracteres.")),
    relationship: z.enum(["madre", "padre", "tutor", "abuela", "abuelo", "otro"], { message: "Elige el parentesco." }),
  }).safeParse({ curp: fd.get("curp"), code: fd.get("code"), relationship: fd.get("relationship") });
  if (!parsed.success) return { ok: false, error: "Revisa los datos.", fieldErrors: fieldErrorsFromZod(parsed.error.issues) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_student_link", {
    p_curp: parsed.data.curp, p_code: parsed.data.code, p_relationship: parsed.data.relationship,
  });
  if (error) return fromDbError(error);
  if (!data?.ok) return { ok: false, error: data?.message ?? "No fue posible vincular.", fieldErrors: { code: data?.message ?? "" } };
  revalidatePath("/familia", "layout");
  return { ok: true, message: "Solicitud enviada. La escuela la revisará pronto." };
}

export async function withdrawLink(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Datos inválidos." };
  const supabase = await createClient();
  const { error } = await supabase.from("guardian_students").delete().eq("id", id).eq("status", "pending");
  if (error) return fromDbError(error);
  revalidatePath("/familia/hijos");
  return { ok: true, message: "Solicitud retirada." };
}
