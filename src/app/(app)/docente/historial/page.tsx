import type { Metadata } from "next";
import Link from "next/link";
import { History, ListChecks, CheckCircle2, Circle } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { AppointmentCard } from "@/components/app/appointment-card";
import { EmptyState } from "@/components/app/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { STATUS_META } from "@/lib/constants";
import { formatDate } from "@/lib/datetime";
import type { AppointmentStatus } from "@/lib/types";
import { NotebookArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Historial y acuerdos" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ q?: string; estado?: string; ciclo?: string }> }) {
  const { userId } = await requireSession(["teacher"]);
  const { q, estado, ciclo } = await searchParams;
  const supabase = await createClient();
  const { data: cycles } = await supabase.from("school_cycles").select("id, name, is_current").order("starts_on", { ascending: false });
  const cycleId = ciclo ?? cycles?.find((c) => c.is_current)?.id;

  let query = supabase.from("appointments").select(APPOINTMENT_SELECT).eq("teacher_id", userId)
    .lt("starts_at", new Date().toISOString()).order("starts_at", { ascending: false }).limit(150);
  if (cycleId) query = query.eq("cycle_id", cycleId);
  if (estado && estado in STATUS_META) query = query.eq("status", estado);
  const [{ data }, { data: open }] = await Promise.all([
    query,
    supabase.from("appointment_notes").select("id, body, due_on, completed_at, appointment_id").eq("author_id", userId).eq("kind", "commitment")
      .order("completed_at", { ascending: true, nullsFirst: true }).order("due_on").limit(30),
  ]);
  let rows = (data ?? []) as AppointmentRow[];
  if (q) rows = rows.filter((r) => `${r.student?.full_name} ${r.guardian?.full_name} ${r.folio}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader tone="sun" art={<NotebookArt className="w-20" />} title="Historial y acuerdos" description="Reuniones realizadas y seguimiento de compromisos, por ciclo escolar." />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section>
          <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_180px_160px_auto]">
            <Input name="q" defaultValue={q} placeholder="Buscar estudiante, familia o folio" aria-label="Buscar" />
            <Select name="estado" defaultValue={estado ?? ""} aria-label="Estado">
              <option value="">Todos los estados</option>
              {(Object.keys(STATUS_META) as AppointmentStatus[]).map((s) => <option key={s} value={s}>{STATUS_META[s].short}</option>)}
            </Select>
            <Select name="ciclo" defaultValue={cycleId ?? ""} aria-label="Ciclo escolar">
              {(cycles ?? []).map((c) => <option key={c.id} value={c.id}>Ciclo {c.name}</option>)}
            </Select>
            <Button type="submit" variant="outline">Filtrar</Button>
          </form>
          {rows.length ? <div className="space-y-3">{rows.map((a) => <AppointmentCard key={a.id} a={a} href={`/docente/citas/${a.id}`} perspective="teacher" />)}</div>
            : <EmptyState icon={History} title="Sin reuniones" description="No hay reuniones pasadas con esos filtros." />}
        </section>
        <Card className="h-fit">
          <CardHeader><CardTitle className="flex items-center gap-2"><ListChecks className="size-5 text-ink" /> Compromisos</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(open ?? []).length ? open!.map((c) => (
              <Link key={c.id} href={`/docente/citas/${c.appointment_id}`} className="flex gap-2.5 rounded-xl p-2.5 text-sm hover:bg-ice">
                {c.completed_at ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-mint-dark" /> : <Circle className="mt-0.5 size-4 shrink-0 text-tangerine" />}
                <span className={c.completed_at ? "text-muted line-through" : ""}>{c.body}{c.due_on && <span className="block text-xs text-muted">Vence {formatDate(c.due_on + "T18:00:00Z")}</span>}</span>
              </Link>
            )) : <p className="text-sm text-muted">Aún no registras compromisos.</p>}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
