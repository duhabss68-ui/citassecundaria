import type { Metadata } from "next";
import { ShieldCheck, Mail, Phone, Clock, Users, Search } from "lucide-react";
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
import { PinReset } from "./pin-reset";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { setAccountStatus } from "../actions";

export const metadata: Metadata = { title: "Familias" };

export default async function VerificationsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSession(["admin"]);
  const { q } = await searchParams;
  const supabase = await createClient();
  const term = (q ?? "").replace(/[%,()*]/g, "").trim();
  let famQ = supabase.from("profiles")
    .select("id, full_name, status, created_at, private:profile_private!inner(email, phone, login_phone), links:guardian_students!guardian_students_guardian_id_fkey(status, relationship, student:students(full_name))")
    .eq("role", "guardian").order("created_at", { ascending: false }).limit(term ? 50 : 30);
  if (term) {
    const digits = term.replace(/\D/g, "");
    famQ = digits.length >= 4 ? famQ.ilike("private.login_phone", `%${digits}%`) : famQ.ilike("full_name", `%${term}%`);
  }
  const { data: famData } = await famQ;
  type Fam = { id: string; full_name: string; status: string; created_at: string; private: { email: string; phone: string | null; login_phone: string | null } | null;
    links: { status: string; relationship: string; student: { full_name: string } | null }[] };
  const families = (famData ?? []) as unknown as Fam[];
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
      <PageHeader title="Familias" description="Las familias entran con el talón que entrega la escuela, su celular y un NIP. Aquí puedes buscarlas, darles un NIP nuevo si lo olvidan o desactivar una cuenta." />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
        <Input name="q" defaultValue={q} placeholder="Buscar por nombre o celular" aria-label="Buscar familia" className="h-11" />
        <Button type="submit" variant="outline"><Search /> Buscar</Button>
      </form>
      {families.length === 0 ? <EmptyState icon={Users} title={term ? "Sin resultados" : "Aún no hay familias registradas"} description={term ? "Prueba con otro nombre o con los últimos dígitos del celular." : "Imprime los talones desde «Estudiantes» y entrégalos a cada familia."} /> : (
        <Card className="divide-y divide-mist">
          {families.map((f) => {
            const kids = f.links.filter((l) => l.status === "approved").map((l) => l.student?.full_name).filter(Boolean);
            const contact = f.private?.login_phone ?? f.private?.phone ?? f.private?.email;
            return (
              <div key={f.id} className={`flex flex-wrap items-center gap-3 p-3.5 ${f.status === "suspended" ? "opacity-60" : ""}`}>
                <Avatar name={f.full_name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{f.full_name}{f.status === "suspended" && <span className="ml-2 text-xs font-normal text-muted">(desactivada)</span>}</p>
                  <p className="flex flex-wrap gap-x-3 text-sm text-muted">
                    <span className="inline-flex items-center gap-1">{f.private?.login_phone ? <Phone className="size-3.5" /> : <Mail className="size-3.5" />}{contact}</span>
                    <span>{kids.length ? kids.join(", ") : "Sin estudiantes vinculados"}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {f.private?.login_phone && f.status !== "suspended" && <PinReset userId={f.id} name={f.full_name} />}
                  {f.status === "suspended"
                    ? <ActionButton size="sm" variant="ghost" action={setAccountStatus.bind(null, f.id, "active")}>Reactivar</ActionButton>
                    : <ActionButton size="sm" variant="ghost" className="text-[#c2255c]" action={setAccountStatus.bind(null, f.id, "suspended")} confirm={`¿Desactivar la cuenta de ${f.full_name}? Ya no podrá entrar.`}>Desactivar</ActionButton>}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {rows.length > 0 && (<section className="mt-10"><h2 className="mb-1 text-lg font-semibold">Solicitudes por revisar</h2>
        <p className="mb-3 text-sm text-muted">Vinculaciones hechas antes del acceso con talón. Confirma que la persona es familiar del estudiante.</p>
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
      </section>)}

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
