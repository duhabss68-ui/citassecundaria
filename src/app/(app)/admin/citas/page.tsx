import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, teacherName, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { REASONS, STATUS_META } from "@/lib/constants";
import { addDays, formatDate, formatRange, schoolDate, schoolDateTimeToIso } from "@/lib/datetime";
import type { AppointmentStatus } from "@/lib/types";
import { AdminCancel } from "./admin-cancel";

export const metadata: Metadata = { title: "Citas" };

export default async function AdminAppointments({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; estado?: string; docente?: string; folio?: string }> }) {
  await requireSession(["admin"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const today = schoolDate();
  const from = sp.desde && /^\d{4}-\d{2}-\d{2}$/.test(sp.desde) ? sp.desde : addDays(today, -7);
  const to = sp.hasta && /^\d{4}-\d{2}-\d{2}$/.test(sp.hasta) ? sp.hasta : addDays(today, 30);
  const { data: teachers } = await supabase.from("profiles").select("id, full_name").eq("role", "teacher").order("full_name");

  let q = supabase.from("appointments").select(APPOINTMENT_SELECT).order("starts_at").limit(300);
  if (sp.folio) q = q.eq("folio", sp.folio.toUpperCase().trim());
  else q = q.gte("starts_at", schoolDateTimeToIso(from, "00:00")).lt("starts_at", schoolDateTimeToIso(addDays(to, 1), "00:00"));
  if (sp.estado && sp.estado in STATUS_META) q = q.eq("status", sp.estado);
  if (sp.docente) q = q.eq("teacher_id", sp.docente);
  const { data } = await q;
  const rows = (data ?? []) as AppointmentRow[];

  return (
    <>
      <PageHeader title="Supervisión de citas" description="Todas las citas de la institución. La dirección puede cancelar una cita con motivo; ambas partes son notificadas." />
      <form className="mb-4 grid gap-2 rounded-2xl border-[2.5px] border-ink bg-surface p-3 shadow-[0_5px_0_var(--ink)] sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]">
        <Input type="date" name="desde" defaultValue={from} aria-label="Desde" className="h-10" />
        <Input type="date" name="hasta" defaultValue={to} aria-label="Hasta" className="h-10" />
        <Select name="estado" defaultValue={sp.estado ?? ""} aria-label="Estado" className="h-10"><option value="">Todos los estados</option>{(Object.keys(STATUS_META) as AppointmentStatus[]).map((s) => <option key={s} value={s}>{STATUS_META[s].short}</option>)}</Select>
        <Select name="docente" defaultValue={sp.docente ?? ""} aria-label="Docente" className="h-10"><option value="">Todos los docentes</option>{(teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}</Select>
        <Input name="folio" defaultValue={sp.folio} placeholder="Folio" aria-label="Folio" className="h-10 font-mono uppercase" />
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {rows.length === 0 ? <EmptyState icon={CalendarDays} title="Sin citas en el periodo" /> : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="border-b border-ink/25 text-left text-xs text-muted">
              {["Fecha", "Docente", "Familia / estudiante", "Motivo", "Estado", ""].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-mist">
              {rows.map((a) => (
                <tr key={a.id}>
                  <td className="p-3"><p className="font-medium">{formatDate(a.starts_at)}</p><p className="text-xs text-muted">{formatRange(a.starts_at, a.ends_at)}</p><p className="font-mono text-[11px] text-muted">{a.folio}</p></td>
                  <td className="p-3">{teacherName(a)}</td>
                  <td className="p-3"><p>{a.guardian?.full_name}</p><p className="text-xs text-muted">{a.student?.full_name}</p></td>
                  <td className="p-3">{REASONS[a.reason_category].label}</td>
                  <td className="p-3"><StatusBadge status={a.status} short /></td>
                  <td className="p-3 text-right">{["pending", "confirmed", "rescheduled"].includes(a.status) && new Date(a.starts_at) > new Date() && <AdminCancel id={a.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
