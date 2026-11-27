import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Verifica sesión y rol para rutas de exportación. */
export async function guard(roles: ("admin" | "teacher" | "guardian")[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: new Response("No autorizado", { status: 401 }) } as const;
  const { data: profile } = await supabase.from("profiles").select("id, role, status, school_id").eq("id", user.id).single();
  if (!profile || profile.status !== "active" || !roles.includes(profile.role)) return { error: new Response("Prohibido", { status: 403 }) } as const;
  return { supabase, profile } as const;
}
