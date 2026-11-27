import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";

/** Punto de entrada único: dirige a cada usuario a su panel. */
export default async function Inicio() {
  const { profile } = await requireSession();
  redirect(ROLE_HOME[profile.role]);
}
