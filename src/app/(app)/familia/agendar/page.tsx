import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, UserPlus } from "lucide-react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import type { ChildTeacher, SchoolPolicies } from "@/lib/types";
import { BookingWizard } from "./booking-wizard";
import { CalendarArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Agendar cita" };

export default async function AgendarPage({ searchParams }: { searchParams: Promise<{ estudiante?: string; docente?: string }> }) {
  const { profile } = await requireSession(["guardian"]);
  const { estudiante, docente } = await searchParams;
  const supabase = await createClient();

  if (profile.status !== "active") {
    return (
      <>
        <PageHeader title="Agendar cita" />
        <EmptyState icon={ShieldAlert} title="Tu cuenta está en revisión"
          description="Para proteger a los estudiantes, la escuela verifica tu relación con ellos antes de habilitar las citas. Vincula a tus hijos y espera la confirmación."
          action={<Button asChild><Link href="/familia/hijos">Vincular a mis hijos</Link></Button>} />
      </>
    );
  }

  const [{ data: rows }, { data: policy }] = await Promise.all([
    supabase.rpc("my_children_teachers"),
    supabase.from("school_policies").select("*").eq("school_id", profile.school_id).single<SchoolPolicies>(),
  ]);
  const options = (rows ?? []) as ChildTeacher[];

  if (!options.length) {
    return (
      <>
        <PageHeader title="Agendar cita" />
        <EmptyState icon={UserPlus} title="Aún no hay docentes disponibles"
          description="Vincula a tus hijos con el código de la escuela. Cuando la dirección lo apruebe, aquí aparecerán sus docentes."
          action={<Button asChild><Link href="/familia/hijos">Ir a Mis hijos</Link></Button>} />
      </>
    );
  }

  return (
    <>
      <PageHeader tone="sky" art={<CalendarArt className="w-20" />} title="Agendar una cita" description="Sigue los pasos. Sólo verás los horarios que el docente habilitó para atender a familias." />
      <BookingWizard
        options={options}
        maxAdvanceDays={policy?.max_advance_days ?? 30}
        guidelines={policy?.attention_guidelines ?? ""}
        initialStudent={estudiante ?? null}
        initialTeacher={docente ?? null}
      />
    </>
  );
}
