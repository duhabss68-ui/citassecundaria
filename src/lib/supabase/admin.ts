import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env, serverEnv } from "@/lib/env";

/**
 * Cliente con service_role: omite RLS. Úsalo EXCLUSIVAMENTE en el servidor,
 * después de verificar el rol del usuario (alta de docentes, tareas
 * programadas, envío de correos).
 */
export function createAdminClient() {
  return createClient(env.supabaseUrl, serverEnv().serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
