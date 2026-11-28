import type { Metadata } from "next";
import { GraduationCap, Clock, CheckCircle2, XCircle, KeyRound } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { Avatar } from "@/components/app/avatar";
import { ActionButton } from "@/components/app/action-button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RELATIONSHIPS } from "@/lib/constants";
import { LinkForm } from "./link-form";
import { withdrawLink } from "../actions";
import { KeyArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Mis hijos" };

interface LinkRow {
  id: string; status: "pending" | "approved" | "rejected" | "revoked"; relationship: string; requested_at: string; review_note: string | null;
  student: { full_name: string; enrollments: { group: { name: string; grade: { level: number } | null; cycle: { is_current: boolean } | null } | null }[] } | null;
}

const STATUS = {
  pending: { label: "En revisión", icon: Clock, tone: "bg-sun text-ink" },
  approved: { label: "Verificado", icon: CheckCircle2, tone: "bg-mint text-ink" },
  rejected: { label: "No aprobado", icon: XCircle, tone: "bg-rose-light text-ink" },
  revoked: { label: "Revocado", icon: XCircle, tone: "bg-mist text-ink" },
} as const;

export default async function ChildrenPage() {
  await requireSession(["guardian"]);
  const supabase = await createClient();
  // La familia sólo ve los datos del estudiante cuando el vínculo está aprobado (RLS).
  const { data } = await supabase.from("guardian_students")
    .select("id, status, relationship, requested_at, review_note, student:students(full_name, enrollments:student_enrollments(group:groups(name, grade:grades(level), cycle:school_cycles(is_current))))")
    .order("requested_at", { ascending: false });
  const links = (data ?? []) as unknown as LinkRow[];

  return (
    <>
      <PageHeader tone="rose" art={<KeyArt className="w-20" />} title="Mis hijos" description="Vincula a tus hijos para consultar a sus docentes y agendar citas. La escuela valida cada vínculo para proteger a los estudiantes." />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="space-y-3">
          {links.length === 0 && (
            <Card className="p-8 text-center">
              <GraduationCap className="mx-auto mb-3 size-10 text-ink/50" />
              <p className="font-semibold">Aún no has vinculado a ningún estudiante</p>
              <p className="mt-1 text-sm text-muted">Usa el formulario para enviar tu primera solicitud.</p>
            </Card>
          )}
          {links.map((l) => {
            const s = STATUS[l.status];
            const current = l.student?.enrollments?.find((e) => e.group?.cycle?.is_current)?.group;
            const name = l.student?.full_name ?? "Estudiante (visible al aprobarse)";
            return (
              <Card key={l.id} className="flex items-center gap-4 p-4">
                <Avatar name={name} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{name}</p>
                  <p className="text-sm text-muted">
                    {RELATIONSHIPS.find((r) => r.value === l.relationship)?.label}
                    {current && ` · ${current.grade?.level}° ${current.name}`}
                  </p>
                  {l.review_note && <p className="mt-1 text-sm text-[#c2255c]">{l.review_note}</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-1 font-display text-[13px] font-semibold ${s.tone}`}><s.icon className="size-3.5" />{s.label}</span>
                  {l.status === "pending" && <ActionButton size="sm" variant="ghost" action={withdrawLink.bind(null, l.id)} confirm="¿Retirar esta solicitud?">Retirar</ActionButton>}
                </div>
              </Card>
            );
          })}
        </section>
        <aside>
          <Card className="lg:sticky lg:top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-ink" /> Vincular estudiante</CardTitle>
              <CardDescription>Escribe el código de 8 caracteres que te entregó la dirección o el tutor de grupo. Cada hijo tiene su propio código.</CardDescription>
            </CardHeader>
            <CardContent><LinkForm /></CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}
