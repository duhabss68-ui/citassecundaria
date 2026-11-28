"use client";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  Check, ChevronLeft, ChevronRight, GraduationCap, CalendarDays, Clock, MapPin, FileDown, CalendarPlus,
  Search, Star as StarIcon, Loader2, RefreshCw, AlertCircle, Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/form";
import { Avatar } from "@/components/app/avatar";
import { Conecti, MascotSays, Sparkle, Star } from "@/components/art/illustrations";
import { DateGrid } from "@/components/booking/date-grid";
import { TimeGrid } from "@/components/booking/time-grid";
import { useAvailability } from "@/components/booking/use-availability";
import { buildIcs, downloadIcs } from "@/components/booking/ics";
import { requestAppointment } from "@/lib/appointment-actions";
import { REASONS } from "@/lib/constants";
import { formatDayFull, formatRange, formatTime } from "@/lib/datetime";
import type { ChildTeacher, ReasonCategory, Slot } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS = ["Estudiante", "Docente", "Fecha", "Horario y motivo", "Confirmar"] as const;

export function BookingWizard({ options, maxAdvanceDays, guidelines, initialStudent, initialTeacher }: {
  options: ChildTeacher[]; maxAdvanceDays: number; guidelines: string;
  initialStudent: string | null; initialTeacher: string | null;
}) {
  const students = useMemo(() => {
    const m = new Map<string, { id: string; name: string; group: string; teachers: number }>();
    for (const o of options) {
      const s = m.get(o.student_id) ?? { id: o.student_id, name: o.student_name, group: o.group_label, teachers: 0 };
      s.teachers++; m.set(o.student_id, s);
    }
    return [...m.values()];
  }, [options]);

  const validStudent = students.find((s) => s.id === initialStudent)?.id ?? (students.length === 1 ? students[0].id : null);
  const validTeacher = validStudent && options.some((o) => o.student_id === validStudent && o.teacher_id === initialTeacher) ? initialTeacher : null;

  const [step, setStep] = useState(validTeacher ? 2 : validStudent ? 1 : 0);
  const [studentId, setStudentId] = useState<string | null>(validStudent);
  const [teacherId, setTeacherId] = useState<string | null>(validTeacher);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState<ReasonCategory | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ id: string; folio: string } | null>(null);
  const [pending, start] = useTransition();

  const student = students.find((s) => s.id === studentId);
  const teachers = options.filter((o) => o.student_id === studentId);
  const teacher = teachers.find((t) => t.teacher_id === teacherId);
  const filteredTeachers = teachers.filter((t) =>
    `${t.teacher_name} ${t.subject_name}`.toLowerCase().includes(query.trim().toLowerCase()));

  const { byDate, loading, error, reload, changedAt } = useAvailability({ teacherId, studentId, days: maxAdvanceDays });
  const daySlots = date ? byDate.get(date) ?? [] : [];

  // Si el espacio elegido deja de estar disponible (lo tomó otra familia), se avisa de inmediato.
  const slotStillAvailable = !slot || (byDate.get(date ?? "") ?? []).some((s) => s.starts_at === slot.starts_at);

  const go = (n: number) => { setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const submit = () => {
    if (!studentId || !teacherId || !slot || !reason) return;
    start(async () => {
      const r = await requestAppointment({ studentId, teacherId, startsAt: slot.starts_at, reason, reasonText: reasonText.trim() || undefined });
      if (r.ok && r.data) { setResult(r.data); window.scrollTo({ top: 0, behavior: "smooth" }); }
      else if (!r.ok) {
        toast.error(r.error);
        if (r.code === "taken" || r.code === "not_offered") { setSlot(null); reload(); go(3); }
      }
    });
  };

  if (result && slot && teacher && student) {
    return (
      <Card className="mx-auto max-w-xl overflow-hidden animate-pop">
        <div className="relative border-b-[2.5px] border-ink bg-sun px-6 py-7 text-center" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.35) 2px, transparent 2.2px)", backgroundSize: "20px 20px" }}>
          <Star className="absolute left-6 top-5 w-7 animate-twinkle" color="#fff" />
          <Sparkle className="absolute right-6 top-8 w-6 animate-twinkle" />
          <Conecti mood="wow" className="mx-auto w-24 animate-float" />
          <h2 className="mt-2 font-display text-[30px] font-bold text-ink">¡Lo lograste!</h2>
          <p className="mt-1 text-[16px] font-semibold text-ink/85">Tu solicitud llegó a {teacher.teacher_name}. Te avisaremos cuando la confirme.</p>
        </div>
        <dl className="divide-y divide-mist px-6 py-2 text-[15px]">
          {[
            ["Folio", <span key="f" className="font-mono font-bold tracking-wider">{result.folio}</span>],
            ["Docente", `${teacher.teacher_name} · ${teacher.subject_name}`],
            ["Estudiante", `${student.name} (${student.group})`],
            ["Fecha", formatDayFull(slot.starts_at)],
            ["Hora", formatRange(slot.starts_at, slot.ends_at)],
            ["Lugar", slot.location],
            ["Estado", <span key="s" className="font-semibold text-tangerine">Pendiente de confirmación</span>],
          ].map(([k, v]) => (
            <div key={String(k)} className="flex justify-between gap-4 py-3"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>
          ))}
        </dl>
        <div className="grid gap-2 border-t border-ink/25 p-6 sm:grid-cols-2">
          <Button asChild variant="outline"><a href={`/api/comprobante/${result.id}`} target="_blank" rel="noopener"><FileDown /> Comprobante PDF</a></Button>
          <Button variant="outline" onClick={() => downloadIcs(`cita-${result.folio}.ics`, buildIcs({
            folio: result.folio, title: `Reunión con ${teacher.teacher_name}`, description: `Folio ${result.folio}. Estudiante: ${student.name}.`,
            location: slot.location, start: slot.starts_at, end: slot.ends_at,
          }))}><CalendarPlus /> Agregar a mi calendario</Button>
          <Button asChild className="sm:col-span-2"><Link href={`/familia/citas/${result.id}`}>Ver mi cita</Link></Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        {/* Indicador de pasos */}
        <nav aria-label="Progreso" className="mb-6">
          <p className="mb-2 text-sm font-medium text-muted sm:hidden">Paso {step + 1} de {STEPS.length}: <span className="text-foreground">{STEPS[step]}</span></p>
          <ol className="flex items-center gap-1.5 sm:gap-2">
            {STEPS.map((label, i) => (
              <li key={label} className="flex flex-1 items-center gap-2">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-full border-[2.5px] font-display text-[16px] font-bold transition-colors",
                  i < step ? "border-ink bg-mint text-ink" : i === step ? "border-ink bg-ink text-sun shadow-[0_3px_0_#FFD23F]" : "border-ink/30 bg-white text-ink/45")}
                  aria-current={i === step ? "step" : undefined}>
                  {i < step ? <Check className="size-4" /> : i + 1}
                </span>
                <span className={cn("hidden text-sm font-medium xl:block", i === step ? "text-foreground" : "text-muted")}>{label}</span>
                {i < STEPS.length - 1 && <span className={cn("h-1 flex-1 rounded-full", i < step ? "bg-ink" : "bg-ink/15")} />}
              </li>
            ))}
          </ol>
        </nav>

        <div key={step} className="animate-fade-in">
          {step === 0 && (
            <section aria-labelledby="s0">
              <h2 id="s0" className="sr-only">Estudiante</h2><MascotSays className="mb-6">¿Para cuál de tus hijos es la cita?</MascotSays>
              <div className="grid gap-3 sm:grid-cols-2">
                {students.map((s) => (
                  <button key={s.id} type="button" onClick={() => { setStudentId(s.id); setTeacherId(null); setDate(null); setSlot(null); go(1); }}
                    className={cn("sticker sticker-hover flex items-center gap-4 p-4 text-left", studentId === s.id && "bg-sun-soft")}>
                    <Avatar name={s.name} size={52} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-semibold">{s.name}</span>
                      <span className="block text-sm text-muted">{s.group} · {s.teachers} docentes</span>
                    </span>
                    <ChevronRight className="size-5 text-ink/50" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {step === 1 && (
            <section aria-labelledby="s1">
              <h2 id="s1" className="sr-only">Docente</h2>
              <MascotSays className="mb-6">¿Con quién quieres platicar? <span className="block font-sans text-[15px] font-semibold text-ink/75">Estos son los maestros de {student?.name}.</span></MascotSays>
              {teachers.length > 5 && (
                <div className="relative mb-4">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-ink/50" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre o asignatura" className="pl-11" aria-label="Buscar docente" />
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredTeachers.map((t) => (
                  <button key={`${t.teacher_id}-${t.subject_name}`} type="button" disabled={!t.accepts_requests}
                    onClick={() => { setTeacherId(t.teacher_id); setDate(null); setSlot(null); go(2); }}
                    className={cn("sticker flex items-center gap-4 p-4 text-left transition-transform enabled:hover:-translate-y-0.5 disabled:opacity-60", teacherId === t.teacher_id && "bg-sun-soft")}>
                    <Avatar name={t.teacher_name} src={t.avatar_path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${t.avatar_path}` : null} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{t.teacher_name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                        <span className="size-2 rounded-full" style={{ background: t.subject_color }} aria-hidden />{t.subject_name}
                      </span>
                      {t.is_tutor && <span className="mt-1 inline-flex items-center gap-1 text-xs font-extrabold text-ink [&_svg]:fill-sun"><StarIcon className="size-3" /> Tutor(a) del grupo</span>}
                      {!t.accepts_requests && <span className="mt-1 block text-xs font-medium text-[#c2255c]">No recibe solicitudes por ahora</span>}
                    </span>
                    <ChevronRight className="size-5 text-ink/50" />
                  </button>
                ))}
              </div>
              {filteredTeachers.length === 0 && <p className="py-8 text-center text-muted">No hay coincidencias.</p>}
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="s2">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 id="s2" className="font-display text-[22px] font-semibold text-ink">Elige una fecha</h2>
                  <p className="text-sm text-muted">Los días marcados tienen horarios disponibles.</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => reload()} aria-label="Actualizar disponibilidad"><RefreshCw className={cn(loading && "animate-spin")} /></Button>
              </div>
              {loading && byDate.size === 0 ? (
                <div className="grid h-80 place-items-center rounded-2xl border-2 border-ink bg-surface text-muted"><Loader2 className="size-6 animate-spin" /></div>
              ) : error ? (
                <p className="rounded-2xl bg-rose-soft p-4 text-[#c2255c]">{error}</p>
              ) : byDate.size === 0 ? (
                <div className="rounded-2xl border border-dashed border-ink/30 bg-surface p-8 text-center">
                  <CalendarDays className="mx-auto mb-3 size-8 text-ink/50" />
                  <p className="font-semibold">Sin horarios disponibles por ahora</p>
                  <p className="mt-1 text-sm text-muted">El docente no tiene espacios libres en los próximos {maxAdvanceDays} días. Intenta con otro docente o vuelve más tarde.</p>
                </div>
              ) : (
                <DateGrid available={byDate} selected={date} maxDays={maxAdvanceDays} onSelect={(d) => { setDate(d); setSlot(null); go(3); }} />
              )}
            </section>
          )}

          {step === 3 && date && (
            <section aria-labelledby="s3" className="space-y-6">
              <div>
                <h2 id="s3" className="font-display text-[22px] font-semibold text-ink">{formatDayFull(`${date}T18:00:00Z`)}</h2>
                <p className="mb-4 text-sm text-muted">Elige el horario. Cada cita dura {teacher?.slot_minutes} minutos.</p>
                {daySlots.length ? (
                  <TimeGrid slots={daySlots} selected={slot?.starts_at ?? null} onSelect={setSlot} />
                ) : (
                  <p className="rounded-xl bg-sun-soft p-4 text-sm text-ink">Los horarios de este día ya se ocuparon. <button className="font-semibold underline" onClick={() => go(2)}>Elige otra fecha</button>.</p>
                )}
                {changedAt > 0 && <p className="mt-2 text-xs text-muted" aria-live="polite">Disponibilidad actualizada en tiempo real.</p>}
              </div>
              <div>
                <h3 className="mb-3 font-semibold">¿Cuál es el motivo de la reunión?</h3>
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Motivo">
                  {(Object.keys(REASONS) as ReasonCategory[]).map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={reason === k} onClick={() => setReason(k)}
                      className={cn("rounded-2xl border-[2.5px] border-ink p-3 text-left shadow-[0_3px_0_var(--ink)] transition-all hover:-translate-y-0.5",
                        reason === k ? "bg-sky-light" : "bg-white")}>
                      <span className="flex items-center gap-2 text-[15px] font-semibold">
                        <span className={cn("grid size-6 place-items-center rounded-full border-[2.5px] border-ink", reason === k ? "bg-ink" : "bg-white")}>
                          {reason === k && <Check className="size-3.5 text-sun" strokeWidth={4} />}
                        </span>
                        {REASONS[k].label}
                      </span>
                      <span className="mt-0.5 block pl-7 text-xs text-muted">{REASONS[k].hint}</span>
                    </button>
                  ))}
                </div>
                <label htmlFor="reasonText" className="mb-1.5 mt-4 block text-sm font-medium">Cuéntale brevemente al docente <span className="font-normal text-muted">(opcional)</span></label>
                <Textarea id="reasonText" value={reasonText} onChange={(e) => setReasonText(e.target.value.slice(0, 500))} maxLength={500}
                  placeholder="Ej. Quiero saber cómo va mi hijo en las tareas de este bimestre." />
                <p className="mt-1 text-right text-xs text-muted">{reasonText.length}/500</p>
              </div>
            </section>
          )}

          {step === 4 && slot && teacher && student && reason && (
            <section aria-labelledby="s4">
              <h2 id="s4" className="mb-4 text-lg font-semibold">Revisa y confirma tu solicitud</h2>
              {!slotStillAvailable && (
                <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-rose-soft p-4 text-sm text-[#c2255c] border-2 border-ink">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" /> Otra familia acaba de reservar este horario. <button className="font-semibold underline" onClick={() => { setSlot(null); go(3); }}>Elige otro</button>.
                </p>
              )}
              <Card className="divide-y divide-mist">
                {[
                  { icon: GraduationCap, label: "Estudiante", value: `${student.name} · ${student.group}`, edit: 0 },
                  { icon: StarIcon, label: "Docente", value: `${teacher.teacher_name} · ${teacher.subject_name}`, edit: 1 },
                  { icon: CalendarDays, label: "Fecha", value: formatDayFull(slot.starts_at), edit: 2 },
                  { icon: Clock, label: "Hora", value: formatRange(slot.starts_at, slot.ends_at), edit: 3 },
                  { icon: MapPin, label: "Lugar", value: slot.location, edit: null },
                  { icon: Info, label: "Motivo", value: REASONS[reason].label + (reasonText ? ` — “${reasonText}”` : ""), edit: 3 },
                ].map(({ icon: I, label, value, edit }) => (
                  <div key={label} className="flex items-start gap-3 p-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-soft text-ink"><I className="size-[18px]" /></span>
                    <div className="min-w-0 flex-1"><p className="text-xs font-medium text-muted">{label}</p><p className="font-medium">{value}</p></div>
                    {edit !== null && <button className="text-sm font-semibold text-ink hover:underline" onClick={() => go(edit)}>Cambiar</button>}
                  </div>
                ))}
              </Card>
              {guidelines && <p className="mt-4 flex gap-2 rounded-xl bg-sky-soft p-4 text-sm text-ink border-2 border-ink"><Info className="mt-0.5 size-4 shrink-0" />{guidelines}</p>}
            </section>
          )}
        </div>

        {/* Navegación */}
        <div className={cn("z-10 mt-6 flex gap-3 rounded-2xl py-3 lg:static lg:bg-transparent lg:p-0", step >= 3 && "sticky bottom-[calc(4.8rem+env(safe-area-inset-bottom))] bg-background/95")}>
          {step > 0 && (
            <Button variant="outline" size="lg" onClick={() => go(step - 1)} disabled={pending}><ChevronLeft /> Atrás</Button>
          )}
          {step === 3 && (
            <Button size="lg" className="flex-1" disabled={!slot || !reason} onClick={() => go(4)}>
              {!slot ? "Elige un horario" : !reason ? "Elige el motivo" : <>Continuar <ChevronRight /></>}
            </Button>
          )}
          {step === 4 && (
            <Button size="lg" className="flex-1" onClick={submit} loading={pending} disabled={!slotStillAvailable}>
              Confirmar solicitud
            </Button>
          )}
        </div>
      </div>

      {/* Resumen lateral (escritorio) */}
      <aside className="hidden lg:block">
        <Card className="sticky top-24 p-5">
          <p className="mb-4 text-sm font-semibold">Tu solicitud</p>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-2"><GraduationCap className="size-4 text-muted" />{student ? student.name : <span className="text-muted">Estudiante</span>}</li>
            <li className="flex gap-2"><StarIcon className="size-4 text-muted" />{teacher ? teacher.teacher_name : <span className="text-muted">Docente</span>}</li>
            <li className="flex gap-2"><CalendarDays className="size-4 text-muted" />{date ? formatDayFull(`${date}T18:00:00Z`) : <span className="text-muted">Fecha</span>}</li>
            <li className="flex gap-2"><Clock className="size-4 text-muted" />{slot ? `${formatTime(slot.starts_at)} h` : <span className="text-muted">Hora</span>}</li>
          </ul>
        </Card>
      </aside>
    </div>
  );
}
