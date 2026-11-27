import { requireSession, getSchool, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/app/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, userId } = await requireSession();
  const supabase = await createClient();
  const school = await getSchool();

  const unreadQ = supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  const requestsQ = profile.role === "teacher"
    ? supabase.from("appointments").select("id", { count: "exact", head: true })
        .eq("teacher_id", userId).eq("awaiting_role", "teacher").gt("starts_at", new Date().toISOString())
    : null;
  const verificationsQ = profile.role === "admin"
    ? supabase.from("guardian_students").select("id", { count: "exact", head: true }).eq("status", "pending")
    : null;

  const [unread, requests, verifications] = await Promise.all([unreadQ, requestsQ, verificationsQ]);

  return (
    <AppShell
      role={profile.role}
      userId={userId}
      name={profile.full_name}
      avatarUrl={publicStorageUrl("avatars", profile.avatar_path)}
      school={{
        name: school?.name ?? "Escuela Secundaria Francisco Severo Maldonado",
        shortName: school?.short_name ?? "Severo Maldonado",
        logoUrl: publicStorageUrl("branding", school?.logo_path),
      }}
      unread={unread.count ?? 0}
      badges={{ requests: requests?.count ?? 0, verifications: verifications?.count ?? 0 }}
    >
      {children}
    </AppShell>
  );
}
