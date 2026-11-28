import type { Metadata } from "next";
import Link from "next/link";
import { Users, ChevronRight } from "lucide-react";
import { requireSession, publicStorageUrl } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/app/empty-state";
import { Avatar } from "@/components/app/avatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StaffDialog } from "./staff-dialog";
import { SchoolArt } from "@/components/art/illustrations";

export const metadata: Metadata = { title: "Docentes" };

export default async function TeachersAdmin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireSession(["admin"]);
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data: cycle } = await supabase.from("school_cycles").select("id").eq("is_current", true).maybeSingle();
  const [{ data: staff }, { data: assigns }, { data: office }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, status, role, avatar_path, teacher:teachers(title, accepts_requests, slot_minutes)").in("role", ["teacher", "admin"]).order("full_name"),
    supabase.from("teacher_assignments").select("teacher_id").eq("cycle_id", cycle?.id ?? ""),
    supabase.from("office_hours").select("teacher_id").eq("cycle_id", cycle?.id ?? "").eq("is_active", true),
  ]);
  const count = (list: { teacher_id: string }[] | null, id: string) => (list ?? []).filter((x) => x.teacher_id === id).length;
  const rows = (staff ?? []).filter((s) => !q || s.full_name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader tone="sky" art={<SchoolArt className="w-24" />} title="Personal docente y directivo" description="Registra, activa o desactiva cuentas y consulta horarios." actions={<StaffDialog />} />
      <form className="mb-4 max-w-sm"><input name="q" defaultValue={q} placeholder="Buscar por nombre…" aria-label="Buscar" className="h-11 w-full rounded-xl border-2 border-ink bg-surface px-4 text-sm focus:border-ink focus:outline-none focus:ring-4 focus:ring-brand/10" /></form>
      {rows.length === 0 ? <EmptyState icon={Users} title="Sin personal registrado" description="Agrega a los docentes para que configuren su horario." /> : (
        <Card className="divide-y divide-mist overflow-hidden">
          {rows.map((s) => {
            const t = s.teacher as unknown as { title: string; accepts_requests: boolean } | null;
            return (
              <Link key={s.id} href={s.role === "teacher" ? `/admin/docentes/${s.id}` : "#"} className="flex items-center gap-4 p-4 hover:bg-ice">
                <Avatar name={s.full_name} src={publicStorageUrl("avatars", s.avatar_path)} size={42} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t?.title} {s.full_name}</p>
                  <p className="text-sm text-muted">{s.role === "admin" ? "Dirección" : `${count(assigns, s.id)} grupos · ${count(office, s.id)} horarios de atención`}</p>
                </div>
                <div className="hidden gap-2 sm:flex">
                  {s.role === "teacher" && t && !t.accepts_requests && <Badge>No recibe solicitudes</Badge>}
                  {s.role === "teacher" && count(office, s.id) === 0 && <Badge className="bg-sun-soft text-ink">Sin horario de atención</Badge>}
                  <Badge className={s.status === "active" ? "bg-mint text-ink" : "bg-rose-light text-ink"}>{s.status === "active" ? "Activo" : s.status === "suspended" ? "Inactivo" : "Pendiente"}</Badge>
                </div>
                {s.role === "teacher" && <ChevronRight className="size-5 text-ink/50" />}
              </Link>
            );
          })}
        </Card>
      )}
    </>
  );
}
