import type { Metadata } from "next";
import { Trash2, BookOpen, Star } from "lucide-react";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Avatar } from "@/components/app/avatar";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_LABEL } from "@/lib/constants";
import { ProfileForm, AvatarForm, AssignmentForm, ChangePinForm } from "./forms";
import { isFamilyEmail } from "@/lib/family-auth";
import { removeAvatar } from "./actions";
import { removeAssignment } from "../docente/actions";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const { profile, email, userId } = await requireSession();
  const supabase = await createClient();
  const { data: priv } = await supabase.from("profile_private").select("*").eq("id", userId).single();
  const pinAccount = !!priv?.login_phone;
  const loginLabel = pinAccount ? `Entras con el celular ${priv.login_phone}` : email;

  let assignments: { id: string; is_tutor: boolean; subject: { name: string; color: string } | null; group: { name: string; grade: { level: number } | null } | null }[] = [];
  let options: { groups: { id: string; label: string }[]; subjects: { id: string; name: string }[] } = { groups: [], subjects: [] };
  if (profile.role === "teacher") {
    const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();
    const [{ data: a }, { data: g }, { data: s }] = await Promise.all([
      supabase.from("teacher_assignments").select("id, is_tutor, subject:subjects(name, color), group:groups(name, grade:grades(level))").eq("teacher_id", userId).eq("cycle_id", cycle?.id ?? ""),
      supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycle?.id ?? "").order("name"),
      supabase.from("subjects").select("id, name").eq("is_active", true).order("name"),
    ]);
    assignments = (a ?? []) as unknown as typeof assignments;
    options = {
      groups: (g ?? []).map((x) => ({ id: x.id, label: `${(x.grade as unknown as { level: number })?.level}° ${x.name}` })).sort((x, y) => x.label.localeCompare(y.label)),
      subjects: (s ?? []) as { id: string; name: string }[],
    };
  }

  return (
    <>
      <PageHeader title="Mi perfil" description="Tus datos de contacto y preferencias de notificación." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit p-6 text-center">
          <Avatar name={profile.full_name} src={publicStorageUrl("avatars", profile.avatar_path)} size={96} className="mx-auto" />
          <p className="mt-3 text-lg font-semibold">{profile.full_name}</p>
          <p className="text-sm text-muted">{ROLE_LABEL[profile.role]} · {loginLabel}</p>
          <div className="mt-5 space-y-2 text-left">
            <AvatarForm />
            {profile.avatar_path && <ActionButton variant="ghost" size="sm" block action={removeAvatar}>Quitar fotografía</ActionButton>}
          </div>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Datos personales y avisos</CardTitle></CardHeader>
            <CardContent>
              <ProfileForm fullName={profile.full_name} phone={priv?.phone ?? ""} notifyEmail={priv?.notify_email ?? true} notifyWhatsapp={priv?.notify_whatsapp ?? false}
                contactEmail={pinAccount ? (isFamilyEmail(priv.email) ? "" : priv.email) : undefined} />
            </CardContent>
          </Card>
          {profile.role === "teacher" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-ink" /> Asignaturas y grupos que atiendo</CardTitle>
                <CardDescription>Determina qué familias pueden solicitarte citas. La dirección puede verificarlo.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="flex flex-wrap gap-2">
                  {assignments.map((a) => (
                    <li key={a.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-white py-1 pl-3 pr-1 text-sm">
                      <span className="size-2 rounded-full" style={{ background: a.subject?.color }} />
                      <span className="font-medium">{a.group?.grade?.level}° {a.group?.name}</span> · {a.subject?.name}
                      {a.is_tutor && <Star className="size-3.5 text-tangerine" aria-label="Tutor" />}
                      <ActionButton variant="ghost" size="icon" className="size-7" action={removeAssignment.bind(null, a.id)} confirm="¿Retirar este grupo?" aria-label="Retirar"><Trash2 /></ActionButton>
                    </li>
                  ))}
                  {!assignments.length && <li className="text-sm text-muted">Aún no registras grupos.</li>}
                </ul>
                <AssignmentForm groups={options.groups} subjects={options.subjects} />
              </CardContent>
            </Card>
          )}
          <Card>
            {pinAccount ? (
              <>
                <CardHeader><CardTitle>Mi NIP</CardTitle><CardDescription>Con tu celular y este NIP entras a Severo Conecta. Si lo olvidas, la dirección te da uno nuevo.</CardDescription></CardHeader>
                <CardContent><ChangePinForm /></CardContent>
              </>
            ) : (
              <>
                <CardHeader><CardTitle>Seguridad</CardTitle><CardDescription>Para cambiar tu contraseña te enviaremos un enlace seguro a tu correo.</CardDescription></CardHeader>
                <CardContent><a href="/recuperar" className="text-sm font-semibold text-ink hover:underline">Cambiar contraseña</a></CardContent>
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
