import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, MessageSquareText, GraduationCap } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_SELECT, groupLabel, type AppointmentRow } from "@/lib/queries";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Avatar } from "@/components/app/avatar";
import { Card } from "@/components/ui/card";
import { REASONS } from "@/lib/constants";
import { formatDayFull, formatRange, relativeFromNow } from "@/lib/datetime";
import { QuickResponse } from "./quick-response";
import { BellArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Solicitudes" };

export default async function RequestsPage() {
  const { userId } = await requireSession(["teacher"]);
  const supabase = await createClient();
  const { data } = await supabase.from("appointments").select(APPOINTMENT_SELECT)
    .eq("teacher_id", userId).eq("awaiting_role", "teacher").gt("starts_at", new Date().toISOString()).order("starts_at");
  const rows = (data ?? []) as AppointmentRow[];

  return (
    <>
      <PageHeader tone="rose" art={<BellArt className="w-20" />} title="Solicitudes" description="Acepta, rechaza o propone otro horario. Las familias reciben tu respuesta al instante." />
      {rows.length === 0 ? <EmptyState icon={Inbox} title="No hay solicitudes pendientes" description="Te avisaremos cuando una familia solicite una cita." /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {rows.map((a) => (
            <Card key={a.id} className="flex flex-col p-5">
              <div className="flex items-start gap-3">
                <Avatar name={a.guardian?.full_name ?? "Familia"} size={44} />
                <div className="min-w-0 flex-1">
                  <Link href={`/docente/citas/${a.id}`} className="font-semibold hover:underline">{a.guardian?.full_name}</Link>
                  <p className="flex items-center gap-1 text-sm text-muted"><GraduationCap className="size-3.5" />{a.student?.full_name} · {groupLabel(a)}</p>
                </div>
                <StatusBadge status={a.status} short />
              </div>
              <div className="mt-4 rounded-xl bg-ice p-3.5">
                <p className="font-semibold">{formatDayFull(a.starts_at)}</p>
                <p className="text-sm text-muted">{formatRange(a.starts_at, a.ends_at)} · {a.location}</p>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm font-medium"><MessageSquareText className="size-4 text-muted" />{REASONS[a.reason_category].label}</p>
              {a.reason_text && <p className="mt-1 text-sm text-ink/80">“{a.reason_text}”</p>}
              <p className="mt-2 text-xs text-muted">Recibida {relativeFromNow(a.created_at)}</p>
              <QuickResponse id={a.id} guardianName={a.guardian?.full_name ?? "la familia"} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
