/**
 * Crea (o promueve) la primera cuenta de Dirección.
 *   npm run create:admin -- --email directora@escuela.edu.mx --name "Nombre Completo"
 * Requiere NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env.local
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

config({ path: ".env.local" });
const arg = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const email = arg("email");
const name = arg("name");
if (!email || !name) { console.error('Uso: npm run create:admin -- --email correo@escuela.mx --name "Nombre"'); process.exit(1); }

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

async function main() {
  const { data: school } = await db.from("schools").select("id").eq("slug", process.env.NEXT_PUBLIC_SCHOOL_SLUG ?? "fsm").single();
  if (!school) throw new Error("No existe la escuela. Ejecuta supabase/seed.sql primero.");

  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find((u) => u.email?.toLowerCase() === email!.toLowerCase());
  let id = existing?.id;
  if (!existing) {
    const { data, error } = await db.auth.admin.createUser({
      email, email_confirm: true, password: randomBytes(24).toString("base64url") + "Aa1!",
      app_metadata: { role: "admin", school_id: school.id }, user_metadata: { full_name: name },
    });
    if (error) throw error;
    id = data.user.id;
  } else {
    await db.auth.admin.updateUserById(existing.id, { app_metadata: { role: "admin", school_id: school.id } });
    await db.from("profiles").update({ role: "admin", status: "active", full_name: name }).eq("id", existing.id);
  }
  const { data: link, error } = await db.auth.admin.generateLink({ type: "recovery", email: email!, options: { redirectTo: `${site}/auth/confirm?next=/restablecer` } });
  if (error) throw error;
  console.log(`\n✔ Cuenta de Dirección lista (${id}).`);
  console.log(`  Abre este enlace (válido 24 h, un solo uso) para definir la contraseña:\n  ${site}/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery&next=/restablecer\n`);
}
main().catch((e) => { console.error("✖", e.message ?? e); process.exit(1); });
