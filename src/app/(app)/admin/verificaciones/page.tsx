import type { Metadata } from "next";
import { ShieldCheck, Mail, Phone, Clock } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Avatar } from "@/components/app/avatar";
import { ActionButton } from "@/components/app/action-button";
import { Card } from "@/components/ui/card";
import { RELATIONSHIPS } from "@/lib/constants";
import { relativeFromNow } from "@/lib/datetime";
import { ReviewButtons } from "./review-buttons";
import { setAccountStatus } from "../actions";
import { ShieldArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Verificaciones" };

export default async function VerificationsPage() {
  await requireSession(["admin"]);
  const supabase = await createClient();
  const [{ data: links }, { data: orphan }] = await Promise.all([
    supabase.from("guardian_students")
      .select("id, relationship, requested_at, guardian:profiles!guardian_students_guardian_id_fkey(id, full_name, status, private:profile_private(email, phone)), student:students(full_name, enrollment_code, enrollments:student_enrollments(group:groups(name, grade:grades(level), cycle:school_cycles(is_current))))")
      .eq("status", "pending").order("requested_at"),
    supabase.from("profiles").select("id, full_name, created_at, private:profile_private(email)").eq("role", "guardian").eq("status", "pending").order("created_at", { ascending: false }).limit(50),
  ]);
  type Link = { id: string; relationship: string; requested_at: string;
    guardian: { id: string; full_name: string; status: string; private: { email: string; phone: string | null } | null } | null;
    student: { full_name: string; enrollment_code: string | null; enrollments: { group: { name: string; grade: { level: number } | null; cycle: { is_current: boolean } | null } | null }[] } | null };
  const rows = (links ?? []) as unknown as Link[];
  const withLinks = new Set(rows.map((r) => r.guardian?.id));
  const pendingAccounts = (orphan ?? []).filter((p) => !withLinks.has(p.id));

  return (
    <>
      <PageHeader tone="mint" art={<ShieldArt className="w-20" />} title="Verificaciones" description="Confirma que cada persona es madre, padre o tutor del estudiante antes de darle acceso. Aprobar un vínculo verifica también la cuenta." />
      {rows.length === 0 ? <EmptyState icon={ShieldCheck} title="No hay solicitudes pendientes" description="Todas las vinculaciones están al día." /> : (
        <div className="space-y-3">
          {rows.map((r) => {
            const g = r.student?.enrollments?.find((e) => e.group?.cycle?.is_current)?.group;
            return (
              <Card key={r.id} className="grid gap-4 p-4 md:grid-cols-[1fr_1fr_auto] md:items-center">
                <div className="flex items-center gap-3">
                  <Avatar name={r.guardian?.full_name ?? "?"} size={44} />
                  <div className="min-w-0">
                    <p className="font-semibold">{r.guardian?.full_name}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted">
                      <span className="inline-flex items-center gap-1"><Mail className="size-3.5" />{r.guardian?.private?.email}</span>
                      {r.guardian?.private?.phone && <span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{r.guardian.private.phone}</span>}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-ice p-3 text-sm">
                  <p><span className="text-muted">{RELATIONSHIPS.find((x) => x.value === r.relationship)?.label} de </span><span className="font-semibold">{r.student?.full_name}</span></p>
                  <p className="text-xs text-muted">{g ? `${g.grade?.level}° ${g.name}` : "Sin grupo"}{r.student?.enrollment_code ? ` · Matrícula ${r.student.enrollment_code}` : ""}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted"><Clock className="size-3" />Solicitado {relativeFromNow(r.requested_at)} · validado con código institucional</p>
                </div>
                <ReviewButtons linkId={r.id} />
              </Card>
            );
          })}
        </div>
      )}

      {pendingAccounts.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-1 text-lg font-semibold">Cuentas sin solicitud de vinculación</h2>
          <p className="mb-3 text-sm text-muted">Familias registradas que aún no capturan el código de su hijo. No pueden agendar hasta vincularse.</p>
          <Card className="divide-y divide-mist">
            {pendingAccounts.map((p) => (
              <div key={p.id} className="flex items-center gap-3 p-3.5">
                <Avatar name={p.full_name} size={36} />
                <div className="min-w-0 flex-1"><p className="font-medium">{p.full_name}</p><p className="text-sm text-muted">{(p.private as unknown as { email: string } | null)?.email} · {relativeFromNow(p.created_at)}</p></div>
                <ActionButton size="sm" variant="ghost" className="text-[#c2255c]" action={setAccountStatus.bind(null, p.id, "suspended")} confirm="¿Desactivar esta cuenta?">Desactivar</ActionButton>
              </div>
            ))}
          </Card>
        </section>
      )}
    </>
  );
}
