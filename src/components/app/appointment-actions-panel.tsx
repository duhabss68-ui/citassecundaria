"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X, CalendarClock, Ban, UserCheck, UserX, FileDown, CalendarPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { DateGrid } from "@/components/booking/date-grid";
import { TimeGrid } from "@/components/booking/time-grid";
import { useAvailability } from "@/components/booking/use-availability";
import { buildIcs, downloadIcs } from "@/components/booking/ics";
import {
  cancelAppointment, markAttendance, rescheduleAppointment, respondAppointment,
} from "@/lib/appointment-actions";
import { formatDayFull, schoolDate, schoolDateTimeToIso } from "@/lib/datetime";
import type { AppRole, AppointmentStatus, Slot } from "@/lib/types";
import type { ActionResult } from "@/lib/action-result";

interface Props {
  appointment: {
    id: string; folio: string; status: AppointmentStatus; awaiting_role: AppRole | null;
    starts_at: string; ends_at: string; teacher_id: string; student_id: string; location: string;
  };
  role: AppRole;
  counterpartName: string;
  maxAdvanceDays: number;
}

export function AppointmentActionsPanel({ appointment: a, role, counterpartName, maxAdvanceDays }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<null | "decline" | "reschedule" | "cancel">(null);
  const [message, setMessage] = useState("");

  const [now] = useState(() => Date.now());
  const future = new Date(a.starts_at).getTime() > now;
  const active = ["pending", "confirmed", "rescheduled"].includes(a.status);
  const awaitingMe = a.awaiting_role === role && future && active;
  const canMarkAttendance = role === "teacher" && new Date(a.starts_at).getTime() <= now + 10 * 60_000
    && ["pending", "confirmed", "rescheduled", "attended", "no_show"].includes(a.status);

  const run = (fn: () => Promise<ActionResult>, close = true) => start(async () => {
    const r = await fn();
    if (r.ok) { toast.success(r.message ?? "Listo."); if (close) { setOpen(null); setMessage(""); } router.refresh(); }
    else toast.error(r.error);
  });

  return (
    <div className="flex flex-col gap-2">
      {awaitingMe && (
        <div className="mb-1 rounded-xl bg-accent-50 p-3 text-sm text-accent-700 ring-1 ring-accent-100">
          {a.status === "rescheduled" ? "Se propuso un nuevo horario. ¿Puedes asistir?" : role === "teacher" ? "Esta solicitud espera tu respuesta." : "Te invitaron a esta reunión. Confirma tu asistencia."}
        </div>
      )}
      {awaitingMe && (
        <Button variant="success" size="lg" block loading={pending && open === null} onClick={() => run(() => respondAppointment(a.id, true))}>
          <Check /> {role === "teacher" ? "Aceptar cita" : "Confirmar asistencia"}
        </Button>
      )}
      {awaitingMe && (
        <Dialog open={open === "decline"} onOpenChange={(o) => setOpen(o ? "decline" : null)}>
          <DialogTrigger asChild><Button variant="danger-soft" size="lg" block><X /> {role === "teacher" ? "Rechazar" : "No puedo asistir"}</Button></DialogTrigger>
          <DialogContent title={role === "teacher" ? "Rechazar solicitud" : "Declinar reunión"}
            description={role === "teacher" ? `Explica a ${counterpartName} el motivo. Puedes sugerir que agende en otro horario.` : "Avisaremos al docente."}>
            <Field label="Mensaje" htmlFor="decline-msg" optional={role !== "teacher"}>
              <Textarea id="decline-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} autoFocus />
            </Field>
            <Button className="mt-4" variant="danger" block size="lg" loading={pending}
              onClick={() => run(() => respondAppointment(a.id, false, message))}>Enviar respuesta</Button>
          </DialogContent>
        </Dialog>
      )}

      {active && future && (
        <Dialog open={open === "reschedule"} onOpenChange={(o) => setOpen(o ? "reschedule" : null)}>
          <DialogTrigger asChild><Button variant="outline" size="lg" block><CalendarClock /> {role === "guardian" ? "Solicitar otro horario" : "Reprogramar"}</Button></DialogTrigger>
          <DialogContent title={role === "guardian" ? "Solicitar otro horario" : "Proponer nuevo horario"}
            description={role === "guardian" ? "Elige un nuevo espacio disponible. El docente deberá confirmarlo." : `Propón una hora libre de tu jornada. ${counterpartName} deberá confirmarla.`}
            className="sm:max-w-xl">
            {role === "guardian"
              ? <GuardianReschedule a={a} maxAdvanceDays={maxAdvanceDays} pending={pending}
                  onSubmit={(slot, msg) => run(() => rescheduleAppointment(a.id, slot.starts_at, msg))} />
              : <TeacherReschedule pending={pending} onSubmit={(iso, msg) => run(() => rescheduleAppointment(a.id, iso, msg))} />}
          </DialogContent>
        </Dialog>
      )}

      {active && future && (
        <Dialog open={open === "cancel"} onOpenChange={(o) => setOpen(o ? "cancel" : null)}>
          <DialogTrigger asChild><Button variant="ghost" size="lg" block className="text-rose-600 hover:bg-rose-50"><Ban /> Cancelar cita</Button></DialogTrigger>
          <DialogContent title="Cancelar cita" description="Esta acción libera el horario para otras familias y no se puede deshacer.">
            <Field label="Motivo" htmlFor="cancel-msg" optional={role === "guardian"}>
              <Textarea id="cancel-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} />
            </Field>
            <Button className="mt-4" variant="danger" block size="lg" loading={pending}
              onClick={() => run(() => cancelAppointment(a.id, message))}>Sí, cancelar la cita</Button>
          </DialogContent>
        </Dialog>
      )}

      {canMarkAttendance && (
        <div className="mt-1 rounded-2xl border border-border p-3">
          <p className="mb-2 text-sm font-semibold">Registro de asistencia</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant={a.status === "attended" ? "success" : "outline"} disabled={pending} onClick={() => run(() => markAttendance(a.id, true), false)}>
              <UserCheck /> Asistió
            </Button>
            <Button variant={a.status === "no_show" ? "danger" : "outline"} disabled={pending} onClick={() => run(() => markAttendance(a.id, false), false)}>
              <UserX /> No asistió
            </Button>
          </div>
        </div>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button asChild variant="secondary" size="sm"><a href={`/api/comprobante/${a.id}`} target="_blank" rel="noopener"><FileDown /> Comprobante</a></Button>
        <Button variant="secondary" size="sm" onClick={() => downloadIcs(`cita-${a.folio}.ics`, buildIcs({
          folio: a.folio, title: `Reunión escolar con ${counterpartName}`, description: `Folio ${a.folio}`,
          location: a.location, start: a.starts_at, end: a.ends_at,
        }))}><CalendarPlus /> Calendario</Button>
      </div>
    </div>
  );
}

function GuardianReschedule({ a, maxAdvanceDays, pending, onSubmit }: {
  a: Props["appointment"]; maxAdvanceDays: number; pending: boolean; onSubmit: (s: Slot, msg: string) => void;
}) {
  const { byDate, loading } = useAvailability({ teacherId: a.teacher_id, studentId: a.student_id, days: maxAdvanceDays, excludeAppointment: a.id });
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [msg, setMsg] = useState("");
  if (loading && !byDate.size) return <div className="grid h-40 place-items-center"><Loader2 className="size-6 animate-spin text-muted" /></div>;
  if (!byDate.size) return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">No hay otros horarios disponibles por ahora.</p>;
  return (
    <div className="space-y-4">
      <DateGrid available={byDate} selected={date} maxDays={maxAdvanceDays} onSelect={(d) => { setDate(d); setSlot(null); }} />
      {date && (<div><p className="mb-2 text-sm font-semibold">{formatDayFull(`${date}T18:00:00Z`)}</p>
        <TimeGrid slots={byDate.get(date) ?? []} selected={slot?.starts_at ?? null} onSelect={setSlot} /></div>)}
      <Field label="Mensaje para el docente" htmlFor="rs-msg" optional>
        <Input id="rs-msg" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={500} />
      </Field>
      <Button block size="lg" disabled={!slot} loading={pending} onClick={() => slot && onSubmit(slot, msg)}>Enviar solicitud de cambio</Button>
    </div>
  );
}

function TeacherReschedule({ pending, onSubmit }: { pending: boolean; onSubmit: (iso: string, msg: string) => void }) {
  const [date, setDate] = useState(schoolDate());
  const [time, setTime] = useState("09:00");
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha" htmlFor="rt-date"><Input id="rt-date" type="date" value={date} min={schoolDate()} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Hora" htmlFor="rt-time"><Input id="rt-time" type="time" step={300} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <p className="text-xs text-muted">Debe ser una hora libre dentro de tu jornada (no durante clases, horas administrativas, bloqueos ni días inhábiles).</p>
      <Field label="Mensaje para la familia" htmlFor="rt-msg" optional>
        <Textarea id="rt-msg" value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={500} placeholder="Ej. Tengo junta de academia a esa hora, ¿podríamos vernos el jueves?" />
      </Field>
      <Button block size="lg" loading={pending} onClick={() => onSubmit(schoolDateTimeToIso(date, time), msg)}>Proponer horario</Button>
    </div>
  );
}
