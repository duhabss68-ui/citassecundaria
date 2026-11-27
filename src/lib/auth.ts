import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ROLE_HOME } from "@/lib/constants";
import type { AppRole, Profile, School } from "@/lib/types";

export interface Session {
  userId: string;
  email: string;
  profile: Profile;
}

/** Sesión actual validada contra Supabase Auth (deduplicada por solicitud). */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile) return null;
  return { userId: user.id, email: user.email ?? "", profile };
});

/** Exige sesión y, opcionalmente, un rol. Redirige si no se cumple. */
export async function requireSession(roles?: AppRole[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/ingresar");
  if (session.profile.status === "suspended") redirect("/cuenta-suspendida");
  if (roles && !roles.includes(session.profile.role)) redirect(ROLE_HOME[session.profile.role]);
  return session;
}

export const getSchool = cache(async (): Promise<School | null> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_school_branding", {
    p_slug: process.env.NEXT_PUBLIC_SCHOOL_SLUG ?? null,
  });
  const branding = Array.isArray(data) ? data[0] : null;
  if (!branding) return null;
  const session = await getSession();
  if (session) {
    const { data: school } = await supabase.from("schools").select("*").eq("id", session.profile.school_id).single<School>();
    if (school) return school;
  }
  return { ...branding, cct: null, address: null, phone: null, email: null, timezone: "America/Mexico_City" } as School;
});

export function publicStorageUrl(bucket: string, path: string | null | undefined) {
  if (!path) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}
