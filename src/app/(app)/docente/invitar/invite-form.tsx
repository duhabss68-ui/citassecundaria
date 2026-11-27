"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { inviteGuardian } from "@/lib/appointment-actions";
import { REASONS, RELATIONSHIPS } from "@/lib/constants";
import { schoolDate, schoolDateTimeToIso } from "@/lib/datetime";
import type { ReasonCategory } from "@/lib/types";
import { cn } from "@/lib/utils";
import { loadGuardians } from "./load-guardians";

export function InviteForm({ students }: { students: { id: string; name: string; group: string }[] }) {
  const [q, setQ] = useState("");
  const [studentId, setStudentId] = useState<string | null>(null);
  const [guardians, setGuardians] = useState<{ guardian_id: string; full_name: string; relationship: string }[] | null>(null);
  const [guardianId, setGuardianId] = useState<string>("");
  const [date, setDate] = useState(schoolDate());
  const [time, setTime] = useState("09:00");
  const [reason, setReason] = useState<ReasonCategory>("academic");
  const [message, setMessage] = useState("");
  const [location, setLocation] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const filtered = useMemo(() => students.filter((s) => `${s.name} ${s.group}`.toLowerCase().includes(q.toLowerCase())).slice(0, 30), [students, q]);

  useEffect(() => {
    if (!studentId) return;
    loadGuardians(studentId).then((g) => { setGuardians(g); if (g.length === 1) setGuardianId(g[0].guardian_id); });
  }, [studentId]);

  const submit = () => start(async () => {
    if (!studentId || !guardianId) return;
    const r = await inviteGuardian({ studentId, guardianId, startsAt: schoolDateTimeToIso(date, time), reason, message: message || undefined, location: location || undefined });
    if (r.ok) { toast.success(r.message); router.push(`/docente/citas/${r.data!.id}`); } else toast.error(r.error);
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardContent className="space-y-3 pt-5 sm:pt-6">
          <p className="font-semibold">1. Estudiante</p>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o grupo" className="pl-11" aria-label="Buscar estudiante" />
          </div>
          <ul className="max-h-96 space-y-1 overflow-y-auto" role="listbox" aria-label="Estudiantes">
            {filtered.map((s) => (
              <li key={s.id}>
                <button type="button" role="option" aria-selected={studentId === s.id} onClick={() => { if (s.id !== studentId) { setGuardians(null); setGuardianId(""); setStudentId(s.id); } }}
                  className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left", studentId === s.id ? "bg-brand-50 text-brand-700 ring-1 ring-brand-200" : "hover:bg-slate-50")}>
                  <span className="font-medium">{s.name}</span><span className="text-sm text-muted">{s.group}</span>
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className={cn(!studentId && "pointer-events-none opacity-50")}>
        <CardContent className="space-y-4 pt-5 sm:pt-6">
          <p className="font-semibold">2. Detalles de la invitación</p>
          {studentId && guardians && guardians.length === 0 && (
            <p className="flex gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800"><Users className="mt-0.5 size-4 shrink-0" /> Este estudiante aún no tiene tutores verificados en la plataforma. Solicita a la dirección que contacte a la familia.</p>
          )}
          <Field label="Familiar" htmlFor="guardian">
            <Select id="guardian" value={guardianId} onChange={(e) => setGuardianId(e.target.value)} disabled={!guardians?.length}>
              <option value="">{guardians === null && studentId ? "Cargando…" : "Selecciona…"}</option>
              {guardians?.map((g) => <option key={g.guardian_id} value={g.guardian_id}>{g.full_name} ({RELATIONSHIPS.find((r) => r.value === g.relationship)?.label})</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha" htmlFor="inv-date"><Input id="inv-date" type="date" min={schoolDate()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Hora" htmlFor="inv-time"><Input id="inv-time" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          </div>
          <Field label="Motivo" htmlFor="inv-reason">
            <Select id="inv-reason" value={reason} onChange={(e) => setReason(e.target.value as ReasonCategory)}>
              {(Object.keys(REASONS) as ReasonCategory[]).map((k) => <option key={k} value={k}>{REASONS[k].label}</option>)}
            </Select>
          </Field>
          <Field label="Mensaje para la familia" htmlFor="inv-msg" optional>
            <Textarea id="inv-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder="Ej. Me gustaría platicar sobre el avance de su hijo en el proyecto final." />
          </Field>
          <Field label="Lugar" htmlFor="inv-loc" optional><Input id="inv-loc" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} /></Field>
          <p className="flex gap-2 text-xs text-muted"><Sparkles className="mt-0.5 size-3.5 shrink-0" />El sistema verifica que no coincida con tus clases, bloqueos, días inhábiles ni otras citas.</p>
          <Button size="lg" block loading={pending} disabled={!guardianId} onClick={submit}>Enviar invitación</Button>
        </CardContent>
      </Card>
    </div>
  );
}
