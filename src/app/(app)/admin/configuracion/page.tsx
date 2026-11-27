import type { Metadata } from "next";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import type { School, SchoolPolicies } from "@/lib/types";
import { SettingsTabs } from "./settings-tabs";

export const metadata: Metadata = { title: "Configuración" };

export default async function SettingsPage() {
  const { profile } = await requireSession(["admin"]);
  const supabase = await createClient();
  const [{ data: school }, { data: policy }, { data: cycles }] = await Promise.all([
    supabase.from("schools").select("*").eq("id", profile.school_id).single<School>(),
    supabase.from("school_policies").select("*").eq("school_id", profile.school_id).single<SchoolPolicies>(),
    supabase.from("school_cycles").select("*").order("starts_on", { ascending: false }),
  ]);
  return (
    <>
      <PageHeader title="Configuración" description="Identidad institucional, políticas de atención y ciclos escolares." />
      <SettingsTabs school={school!} policy={policy!} cycles={cycles ?? []} logoUrl={publicStorageUrl("branding", school?.logo_path)} />
    </>
  );
}
