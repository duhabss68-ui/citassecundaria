import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCircle2, BadgeCheck, Percent, XCircle, UserX, Users, Info, FileSpreadsheet, FileDown, ShieldCheck } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { MonthlyChart, ReasonsChart, GroupsChart } from "@/components/app/dashboard-charts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { addDays, schoolDate } from "@/lib/datetime";
import { SchoolArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Panel institucional" };

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; grado?: string; grupo?: string }> }) {
  await requireSession(["admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id, name, starts_on, ends_on").eq("is_current", true).maybeSingle();
  const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const from = isDate(sp.desde) ? sp.desde! : cycle?.starts_on ?? addDays(schoolDate(), -90);
  const to = isDate(sp.hasta) ? sp.hasta! : cycle?.ends_on ?? addDays(schoolDate(), 30);

  const [{ data: stats, error }, { data: grades }, { data: groups }, { count: pendingLinks }] = await Promise.all([
    supabase.rpc("admin_stats", { p_from: from, p_to: to, p_grade: sp.grado || null, p_group: sp.grupo || null }),
    supabase.from("grades").select("id, level, name").order("level"),
    supabase.from("groups").select("id, name, grade:grades(level)").eq("cycle_id", cycle?.id ?? "").order("name"),
    supabase.from("guardian_students").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  const k = stats?.kpi ?? {};
  const qs = new URLSearchParams({ desde: from, hasta: to, ...(sp.grado ? { grado: sp.grado } : {}), ...(sp.grupo ? { grupo: sp.grupo } : {}) }).toString();

  return (
    <>
      <PageHeader tone="tangerine" art={<SchoolArt className="w-24" />} title="Panel institucional" eyebrow={cycle ? `Ciclo ${cycle.name}` : undefined}
        description="Participación de las familias en el seguimiento académico."
        actions={<>
          <Button asChild variant="outline"><a href={`/api/reportes/citas?${qs}`}><FileSpreadsheet /> Excel</a></Button>
          <Button asChild variant="outline"><a href={`/api/reportes/estadisticas?${qs}`} target="_blank" rel="noopener"><FileDown /> PDF</a></Button>
        </>} />

      {(pendingLinks ?? 0) > 0 && (
        <Link href="/admin/verificaciones" className="mb-6 flex items-center gap-3 rounded-[22px] border-[2.5px] border-ink bg-sun p-4 text-[15px] font-semibold shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5">
          <ShieldCheck className="size-5 text-tangerine" /><span className="flex-1"><span className="font-semibold">{pendingLinks} solicitud(es) de vinculación</span> esperan verificación.</span>
          <span className="font-semibold text-ink">Revisar →</span>
        </Link>
      )}

      <form className="mb-6 grid gap-2 rounded-2xl border-[2.5px] border-ink bg-surface p-3 shadow-[0_5px_0_var(--ink)] sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]" aria-label="Filtros">
        <label className="text-xs font-medium text-muted">Desde<Input type="date" name="desde" defaultValue={from} className="mt-1 h-10" /></label>
        <label className="text-xs font-medium text-muted">Hasta<Input type="date" name="hasta" defaultValue={to} className="mt-1 h-10" /></label>
        <label className="text-xs font-medium text-muted">Grado
          <Select name="grado" defaultValue={sp.grado ?? ""} className="mt-1 h-10"><option value="">Todos</option>{(grades ?? []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
        </label>
        <label className="text-xs font-medium text-muted">Grupo
          <Select name="grupo" defaultValue={sp.grupo ?? ""} className="mt-1 h-10"><option value="">Todos</option>
            {(groups ?? []).map((g) => <option key={g.id} value={g.id}>{(g.grade as unknown as { level: number })?.level}° {g.name}</option>)}</Select>
        </label>
        <Button type="submit" className="self-end">Aplicar</Button>
      </form>

      {error ? <Card className="p-6 text-[#c2255c]">No fue posible calcular las estadísticas.</Card> : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Citas solicitadas" value={k.total ?? 0} icon={CalendarDays} />
            <StatCard label="Confirmadas" value={k.confirmed ?? 0} icon={CheckCircle2} tone="emerald" />
            <StatCard label="Atendidas" value={k.attended ?? 0} icon={BadgeCheck} tone="sky" />
            <StatCard label="Asistencia de familias" value={k.attendance_rate == null ? "—" : `${k.attendance_rate}%`} icon={Percent} tone="violet" hint="Atendidas ÷ (atendidas + inasistencias)" />
            <StatCard label="Canceladas" value={k.cancelled ?? 0} icon={XCircle} tone="slate" />
            <StatCard label="Inasistencias" value={k.no_show ?? 0} icon={UserX} tone="amber" />
            <StatCard label="Familias participantes" value={k.families ?? 0} icon={Users} tone="brand" />
            <Link href="/admin/estudiantes?sin_reunion=1" className="block rounded-2xl transition-transform hover:-translate-y-0.5">
              <StatCard label="Estudiantes sin reuniones" value={k.students_without_meetings ?? 0} icon={Info} tone="rose" hint={`de ${k.enrolled_students ?? 0} inscritos · ver lista`} />
            </Link>
          </div>

          <p className="flex gap-2.5 rounded-2xl bg-sky-soft p-4 text-sm text-ink border-2 border-ink">
            <Info className="mt-0.5 size-4 shrink-0" />
            <span><strong>Nota de interpretación:</strong> la ausencia de citas registradas no significa necesariamente que exista falta de acompañamiento familiar. Muchas familias se comunican por otros medios (reuniones generales, juntas de padres, llamadas). Usa estos datos como orientación, no como juicio.</span>
          </p>

          <MonthlyChart data={stats?.monthly ?? []} />
          <div className="grid gap-6 xl:grid-cols-2">
            <ReasonsChart data={stats?.by_reason ?? []} />
            <GroupsChart data={stats?.by_group ?? []} />
          </div>
        </div>
      )}
    </>
  );
}
