"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, CalendarRange, Upload, Settings2, Clock, Users, Briefcase, Sparkles, Pause, Play, Trash2,
  FileSpreadsheet, FileText, Download, Info, CopyCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { ActionForm } from "@/components/app/form-action";
import { WEEKDAYS, SLOT_DURATIONS } from "@/lib/constants";
import { hhmm, toMinutes, fromMinutes } from "@/lib/datetime";
import { freeWindows, validateOfficeHour, OFFICE_HOUR_MESSAGES, slotsIn, type Interval } from "@/lib/schedule";
import type { OfficeHour, ScheduleBlock, Teacher, Workday } from "@/lib/types";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";
import {
  addOfficeHour, deleteBlock, deleteOfficeHour, importScheduleFromExcel, saveBlock, saveTeacherSettings,
  saveWorkdays, setOfficeHourActive, uploadScheduleFile,
} from "../actions";

interface Props {
  workdays: Workday[]; blocks: ScheduleBlock[]; officeHours: OfficeHour[]; teacher: Teacher;
  groups: { id: string; label: string }[]; subjects: { id: string; name: string; color: string }[];
  scheduleFileUrl: string | null; scheduleFileName: string | null;
}

type DialogState =
  | { type: "block"; block: Partial<ScheduleBlock> & { weekday: number; starts_at: string; ends_at: string } }
  | { type: "free"; weekday: number; window: Interval }
  | { type: "office"; office: OfficeHour }
  | null;

const PX = 1.15; // píxeles por minuto

export function ScheduleEditor(props: Props) {
  const { workdays, blocks, officeHours, teacher } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [mobileDay, setMobileDay] = useState(() => Math.min(Math.max(((new Date().getDay() + 6) % 7) + 1, 1), 5));

  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) => start(async () => {
    const r = await fn();
    if (r.ok) { toast.success(r.message ?? "Guardado."); after?.(); router.refresh(); } else toast.error(r.error);
  });

  const days = WEEKDAYS.filter((d) => d.value <= 5 || workdays.some((w) => w.weekday === d.value));
  const free = useMemo(() => freeWindows(workdays, blocks), [workdays, blocks]);
  const activeOffice = officeHours.filter((o) => o.is_active);

  const range = useMemo(() => {
    const starts = workdays.map((w) => toMinutes(w.starts_at));
    const ends = workdays.map((w) => toMinutes(w.ends_at));
    const s = starts.length ? Math.min(...starts) : 7 * 60;
    const e = ends.length ? Math.max(...ends) : 15 * 60;
    return { start: Math.floor(s / 60) * 60, end: Math.ceil(e / 60) * 60 };
  }, [workdays]);
  const hours = Array.from({ length: (range.end - range.start) / 60 + 1 }, (_, i) => range.start + i * 60);

  const totals = useMemo(() => {
    const sum = (list: { starts_at: string; ends_at: string }[]) => list.reduce((a, b) => a + toMinutes(b.ends_at) - toMinutes(b.starts_at), 0);
    const freeMin = [...free.values()].flat().reduce((a, i) => a + i.end - i.start, 0);
    return {
      classes: sum(blocks.filter((b) => b.kind === "class")) / 60,
      admin: sum(blocks.filter((b) => b.kind === "admin")) / 60,
      free: freeMin / 60,
      office: sum(activeOffice) / 60,
      slots: activeOffice.reduce((a, o) => a + slotsIn({ start: toMinutes(o.starts_at), end: toMinutes(o.ends_at) }, teacher.slot_minutes), 0),
    };
  }, [blocks, free, activeOffice, teacher.slot_minutes]);

  const subjectColor = (id: string | null) => props.subjects.find((s) => s.id === id)?.color ?? "#2563EB";
  const groupLabel = (id: string | null) => props.groups.find((g) => g.id === id)?.label;
  const subjectName = (id: string | null) => props.subjects.find((s) => s.id === id)?.name;

  const needsSetup = workdays.length === 0;

  return (
    <Tabs defaultValue={needsSetup ? "jornada" : "semana"}>
      <TabsList className="mb-6">
        <TabsTrigger value="semana"><CalendarRange className="size-4" /> Semana</TabsTrigger>
        <TabsTrigger value="jornada"><Clock className="size-4" /> Jornada</TabsTrigger>
        <TabsTrigger value="importar"><Upload className="size-4" /> Importar</TabsTrigger>
        <TabsTrigger value="ajustes"><Settings2 className="size-4" /> Ajustes de atención</TabsTrigger>
      </TabsList>

      {/* ───────────── Cuadrícula semanal ───────────── */}
      <TabsContent value="semana" className="space-y-5 animate-fade-in">
        {needsSetup ? (
          <Card className="p-8 text-center">
            <Clock className="mx-auto mb-3 size-10 text-brand" />
            <p className="text-lg font-semibold">Empieza registrando tu jornada laboral</p>
            <p className="mx-auto mt-1 max-w-md text-muted">Indica tu hora de entrada y salida de cada día en la pestaña «Jornada», o importa tu horario desde Excel.</p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: "Frente a grupo", value: `${totals.classes.toFixed(1)} h`, icon: Users, tone: "text-brand bg-brand-50" },
                { label: "Administrativas", value: `${totals.admin.toFixed(1)} h`, icon: Briefcase, tone: "text-slate-600 bg-slate-100" },
                { label: "Horas libres", value: `${totals.free.toFixed(1)} h`, icon: Clock, tone: "text-amber-700 bg-amber-50" },
                { label: "Atención autorizada", value: `${totals.office.toFixed(1)} h`, icon: Sparkles, tone: "text-emerald-700 bg-emerald-50" },
                { label: "Citas posibles / semana", value: totals.slots, icon: CalendarRange, tone: "text-violet-700 bg-violet-50" },
              ].map(({ label, value, icon: I, tone }) => (
                <div key={label} className="rounded-2xl border border-border/70 bg-surface p-3.5 shadow-soft">
                  <span className={cn("mb-2 grid size-8 place-items-center rounded-lg", tone)}><I className="size-4" /></span>
                  <p className="text-xl font-bold tabular-nums">{value}</p>
                  <p className="text-xs text-muted">{label}</p>
                </div>
              ))}
            </div>

            {totals.office === 0 && totals.free > 0 && (
              <div className="flex gap-3 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900 ring-1 ring-emerald-200">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                <p><span className="font-semibold">Tienes {totals.free.toFixed(1)} horas libres.</span> Toca un espacio marcado como «Libre» y elige «Habilitar atención» para que las familias puedan solicitar citas en él. Las horas libres no se ofrecen automáticamente.</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-muted" aria-label="Simbología">
                <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand-200 ring-1 ring-brand-300" /> Clase</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-slate-200 ring-1 ring-slate-300" /> Administrativa</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-dashed border-amber-400 bg-amber-50" /> Libre (sin autorizar)</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-emerald-500" /> Atención a familias</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded bg-[repeating-linear-gradient(45deg,#e2e8f0_0_3px,#f8fafc_3px_6px)]" /> Fuera de jornada</li>
              </ul>
              <Button size="sm" onClick={() => setDialog({ type: "block", block: { weekday: mobileDay, starts_at: "08:00", ends_at: "08:50", kind: "class" } })}>
                <Plus /> Agregar clase u hora administrativa
              </Button>
            </div>

            {/* Selector de día (móvil) */}
            <div className="flex gap-1.5 overflow-x-auto scrollbar-none sm:hidden" role="tablist" aria-label="Día">
              {days.map((d) => (
                <button key={d.value} role="tab" aria-selected={mobileDay === d.value} onClick={() => setMobileDay(d.value)}
                  className={cn("h-10 flex-1 rounded-xl px-3 text-sm font-semibold", mobileDay === d.value ? "bg-brand text-white" : "bg-surface ring-1 ring-border")}>
                  {d.short}
                </button>
              ))}
            </div>

            <Card className="overflow-hidden p-0">
              <div className="flex">
                {/* Eje de horas */}
                <div className="w-12 shrink-0 border-r border-border bg-slate-50/60 pt-10 sm:w-14">
                  <div className="relative" style={{ height: (range.end - range.start) * PX }}>
                    {hours.map((h) => (
                      <span key={h} className="absolute right-2 -translate-y-1/2 text-[11px] font-medium tabular-nums text-muted" style={{ top: (h - range.start) * PX }}>
                        {fromMinutes(h)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                  {days.map((d) => {
                    const wd = workdays.find((w) => w.weekday === d.value);
                    const dayBlocks = blocks.filter((b) => b.weekday === d.value);
                    const dayOffice = officeHours.filter((o) => o.weekday === d.value);
                    const dayFree = (free.get(d.value) ?? []).flatMap((win) => {
                      // Se resta lo ya autorizado para mostrar sólo lo libre sin autorizar
                      const taken = dayOffice.filter((o) => o.is_active).map((o) => ({ start: toMinutes(o.starts_at), end: toMinutes(o.ends_at) }));
                      let pieces = [win];
                      for (const t of taken) pieces = pieces.flatMap((p) => t.end <= p.start || t.start >= p.end ? [p]
                        : [...(t.start > p.start ? [{ start: p.start, end: t.start }] : []), ...(t.end < p.end ? [{ start: t.end, end: p.end }] : [])]);
                      return pieces.filter((p) => p.end - p.start >= 10);
                    });
                    return (
                      <div key={d.value} className={cn("min-w-0 border-r border-border last:border-r-0", mobileDay !== d.value && "max-sm:hidden")}>
                        <div className="sticky top-0 flex h-10 items-center justify-center border-b border-border bg-slate-50/60 text-sm font-semibold">
                          <span className="hidden md:inline">{d.label}</span><span className="md:hidden">{d.short}</span>
                        </div>
                        <div className="relative" style={{ height: (range.end - range.start) * PX, background: "repeating-linear-gradient(45deg,#f1f5f9 0 6px,#f8fafc 6px 12px)" }}>
                          {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-slate-200/70" style={{ top: (h - range.start) * PX }} aria-hidden />)}
                          {wd && (
                            <div className="absolute inset-x-0 bg-white" style={{ top: (toMinutes(wd.starts_at) - range.start) * PX, height: (toMinutes(wd.ends_at) - toMinutes(wd.starts_at)) * PX }}>
                              {hours.map((h) => <div key={h} className="absolute inset-x-0 border-t border-slate-100" style={{ top: (h - toMinutes(wd.starts_at)) * PX }} aria-hidden />)}
                            </div>
                          )}
                          {dayFree.map((f) => (
                            <button key={`f${f.start}`} type="button" onClick={() => setDialog({ type: "free", weekday: d.value, window: f })}
                              className="group absolute inset-x-1 flex flex-col items-start overflow-hidden rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-2 py-1 text-left text-amber-800 transition-colors hover:border-amber-500 hover:bg-amber-50"
                              style={{ top: (f.start - range.start) * PX + 1, height: (f.end - f.start) * PX - 2 }}
                              aria-label={`${d.label}: hora libre de ${fromMinutes(f.start)} a ${fromMinutes(f.end)}. Toca para habilitar atención.`}>
                              <span className="text-[11px] font-semibold">Libre · {fromMinutes(f.start)}–{fromMinutes(f.end)}</span>
                              {f.end - f.start >= 30 && <span className="hidden text-[11px] font-medium text-amber-700 group-hover:block">+ Habilitar atención</span>}
                            </button>
                          ))}
                          {dayBlocks.map((b) => {
                            const top = (toMinutes(b.starts_at) - range.start) * PX;
                            const h = (toMinutes(b.ends_at) - toMinutes(b.starts_at)) * PX;
                            const color = b.kind === "class" ? subjectColor(b.subject_id) : "#64748B";
                            return (
                              <button key={b.id} type="button" onClick={() => setDialog({ type: "block", block: { ...b, starts_at: hhmm(b.starts_at), ends_at: hhmm(b.ends_at) } })}
                                className="absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-left text-[11px] leading-tight shadow-sm transition-transform hover:scale-[1.02]"
                                style={{ top: top + 1, height: h - 2, background: `color-mix(in oklab, ${color} 16%, white)`, borderLeft: `3px solid ${color}`, color: `color-mix(in oklab, ${color} 70%, black)` }}>
                                <span className="block truncate font-semibold">{b.kind === "class" ? (groupLabel(b.group_id) ?? "Clase") : "Administrativa"}</span>
                                {h > 30 && <span className="block truncate opacity-80">{b.kind === "class" ? subjectName(b.subject_id) ?? b.label : b.label}</span>}
                                {h > 44 && <span className="block opacity-70 tabular-nums">{hhmm(b.starts_at)}–{hhmm(b.ends_at)}</span>}
                              </button>
                            );
                          })}
                          {dayOffice.map((o) => {
                            const top = (toMinutes(o.starts_at) - range.start) * PX;
                            const h = (toMinutes(o.ends_at) - toMinutes(o.starts_at)) * PX;
                            return (
                              <button key={o.id} type="button" onClick={() => setDialog({ type: "office", office: o })}
                                className={cn("absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-left text-[11px] leading-tight shadow-sm ring-1 transition-transform hover:scale-[1.02]",
                                  o.is_active ? "bg-emerald-500 text-white ring-emerald-600" : "bg-slate-100 text-slate-500 ring-slate-300 line-through")}
                                style={{ top: top + 1, height: h - 2 }}>
                                <span className="block truncate font-semibold">{o.is_active ? "Atención a familias" : "Atención pausada"}</span>
                                {h > 30 && <span className="block tabular-nums opacity-90">{hhmm(o.starts_at)}–{hhmm(o.ends_at)}</span>}
                                {h > 44 && o.is_active && <span className="block opacity-90">{slotsIn({ start: toMinutes(o.starts_at), end: toMinutes(o.ends_at) }, teacher.slot_minutes)} citas de {teacher.slot_minutes} min</span>}
                              </button>
                            );
                          })}
                          {!wd && <p className="absolute inset-x-2 top-4 text-center text-xs text-muted">Sin jornada</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          </>
        )}
      </TabsContent>

      {/* ───────────── Jornada ───────────── */}
      <TabsContent value="jornada" className="animate-fade-in">
        <WorkdayEditor workdays={workdays} pending={pending} onSave={(d) => run(() => saveWorkdays(d))} />
      </TabsContent>

      {/* ───────────── Importar ───────────── */}
      <TabsContent value="importar" className="grid gap-6 animate-fade-in lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-emerald-600" /> Importar desde Excel</CardTitle>
            <CardDescription>Descarga la plantilla, llénala con tu horario y súbela. Columnas: Día, Inicio, Fin, Tipo (Clase / Administrativa / Jornada), Grupo (ej. 1A), Asignatura y Nota.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" className="mb-5"><a href="/api/horario/plantilla"><Download /> Descargar plantilla</a></Button>
            <ActionForm action={importScheduleFromExcel} resetOnSuccess>
              {({ pending: p }) => (
                <>
                  <Field label="Archivo .xlsx" htmlFor="xlsx"><Input id="xlsx" name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="h-auto py-2.5" /></Field>
                  <label className="flex items-center gap-2.5 text-sm"><Checkbox name="replace" /> Reemplazar mis clases y horas administrativas actuales</label>
                  <Button type="submit" loading={p}><Upload /> Importar horario</Button>
                </>
              )}
            </ActionForm>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><FileText className="size-5 text-rose-600" /> Horario original</CardTitle>
            <CardDescription>Adjunta el PDF o la foto de tu horario oficial como referencia. Sólo tú y la dirección pueden verlo.</CardDescription>
          </CardHeader>
          <CardContent>
            {props.scheduleFileUrl && (
              <a href={props.scheduleFileUrl} target="_blank" rel="noopener" className="mb-5 flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-slate-50">
                <FileText className="size-8 text-rose-500" /><span className="min-w-0 flex-1 truncate text-sm font-medium">{props.scheduleFileName}</span><span className="text-sm font-semibold text-brand">Ver</span>
              </a>
            )}
            <ActionForm action={uploadScheduleFile} resetOnSuccess>
              {({ pending: p }) => (
                <>
                  <Field label="PDF o imagen (máx. 5 MB)" htmlFor="sched-file"><Input id="sched-file" name="file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp" required className="h-auto py-2.5" /></Field>
                  <Button type="submit" variant="outline" loading={p}><Upload /> {props.scheduleFileUrl ? "Reemplazar archivo" : "Subir archivo"}</Button>
                </>
              )}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>

      {/* ───────────── Ajustes ───────────── */}
      <TabsContent value="ajustes" className="animate-fade-in">
        <Card className="max-w-2xl">
          <CardHeader><CardTitle>Preferencias de atención</CardTitle><CardDescription>Así te verán las familias al agendar.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={saveTeacherSettings}>
              {({ pending: p, errors }) => (
                <>
                  <fieldset>
                    <legend className="mb-2 text-sm font-medium">Duración de cada cita</legend>
                    <div className="grid grid-cols-4 gap-2">
                      {SLOT_DURATIONS.map((m) => (
                        <label key={m} className="cursor-pointer">
                          <input type="radio" name="slot_minutes" value={m} defaultChecked={teacher.slot_minutes === m} className="peer sr-only" />
                          <span className="flex h-14 flex-col items-center justify-center rounded-xl border border-border text-sm transition-all peer-checked:border-brand peer-checked:bg-brand-50 peer-checked:text-brand-700 peer-checked:ring-2 peer-checked:ring-brand-100 peer-focus-visible:ring-4">
                            <span className="text-lg font-bold">{m}</span><span className="text-xs">minutos</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-muted">El cambio aplica a nuevas citas; las ya agendadas conservan su duración.</p>
                  </fieldset>
                  <label className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
                    <span><span className="block font-medium">Recibir solicitudes de familias</span><span className="text-sm text-muted">Desactívalo temporalmente si no puedes atender (p. ej. incapacidad).</span></span>
                    <NativeSwitch name="accepts_requests" defaultChecked={teacher.accepts_requests} />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                    <Field label="Tratamiento" htmlFor="title" error={errors.title}>
                      <Select id="title" name="title" defaultValue={teacher.title}>
                        {["Profr.", "Profra.", "Mtro.", "Mtra.", "Lic.", "Ing.", "Dr.", "Dra."].map((t) => <option key={t}>{t}</option>)}
                      </Select>
                    </Field>
                    <Field label="Lugar de atención predeterminado" htmlFor="default_location" optional>
                      <Input id="default_location" name="default_location" defaultValue={teacher.default_location ?? ""} maxLength={120} placeholder="Ej. Aula 12, edificio B" />
                    </Field>
                  </div>
                  <Field label="Presentación breve" htmlFor="bio" optional hint="Visible para las familias de tus estudiantes.">
                    <Textarea id="bio" name="bio" defaultValue={teacher.bio ?? ""} maxLength={400} />
                  </Field>
                  <Button type="submit" loading={p} className="self-start">Guardar preferencias</Button>
                </>
              )}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>

      {/* ───────────── Diálogos ───────────── */}
      <Dialog open={dialog?.type === "block"} onOpenChange={(o) => !o && setDialog(null)}>
        {dialog?.type === "block" && (
          <DialogContent title={dialog.block.id ? "Editar bloque" : "Agregar bloque"} description="Las clases y horas administrativas nunca se ofrecen a las familias.">
            <BlockForm block={dialog.block} groups={props.groups} subjects={props.subjects} pending={pending}
              onSave={(b) => run(() => saveBlock(b), () => setDialog(null))}
              onDelete={dialog.block.id ? () => run(() => deleteBlock(dialog.block.id!), () => setDialog(null)) : undefined} />
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={dialog?.type === "free"} onOpenChange={(o) => !o && setDialog(null)}>
        {dialog?.type === "free" && (
          <DialogContent title="Espacio libre" description={`${WEEKDAYS.find((w) => w.value === dialog.weekday)?.label}, de ${fromMinutes(dialog.window.start)} a ${fromMinutes(dialog.window.end)}.`}>
            <FreeWindowForm weekday={dialog.weekday} window={dialog.window} teacher={teacher} pending={pending}
              validate={(c) => validateOfficeHour(c, workdays, blocks, officeHours)}
              onEnable={(o) => run(() => addOfficeHour(o), () => setDialog(null))}
              onRegisterBlock={(starts_at, ends_at) => setDialog({ type: "block", block: { weekday: dialog.weekday, starts_at, ends_at, kind: "class" } })} />
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={dialog?.type === "office"} onOpenChange={(o) => !o && setDialog(null)}>
        {dialog?.type === "office" && (
          <DialogContent title="Horario de atención" description={`${WEEKDAYS.find((w) => w.value === dialog.office.weekday)?.label}, ${hhmm(dialog.office.starts_at)}–${hhmm(dialog.office.ends_at)} · ${dialog.office.location ?? teacher.default_location ?? "Lugar predeterminado"}`}>
            <p className="mb-4 text-sm text-muted">Pausar o eliminar este horario no cancela las citas ya agendadas; sólo deja de ofrecerse a nuevas familias.</p>
            <div className="grid gap-2">
              <Button variant="outline" size="lg" loading={pending} onClick={() => run(() => setOfficeHourActive(dialog.office.id, !dialog.office.is_active), () => setDialog(null))}>
                {dialog.office.is_active ? <><Pause /> Pausar temporalmente</> : <><Play /> Reactivar</>}
              </Button>
              <Button variant="danger-soft" size="lg" loading={pending} onClick={() => run(() => deleteOfficeHour(dialog.office.id), () => setDialog(null))}>
                <Trash2 /> Eliminar horario de atención
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </Tabs>
  );
}

/** Switch accesible que participa en formularios nativos. */
function NativeSwitch({ name, defaultChecked }: { name: string; defaultChecked: boolean }) {
  const [on, setOn] = useState(defaultChecked);
  return (<>
    <Switch checked={on} onCheckedChange={setOn} aria-label="Activar" />
    {on && <input type="hidden" name={name} value="on" />}
  </>);
}

function WorkdayEditor({ workdays, pending, onSave }: {
  workdays: Workday[]; pending: boolean; onSave: (d: { weekday: number; starts_at: string; ends_at: string; enabled: boolean }[]) => void;
}) {
  const [rows, setRows] = useState(() => WEEKDAYS.map((d) => {
    const w = workdays.find((x) => x.weekday === d.value);
    return { weekday: d.value, starts_at: w ? hhmm(w.starts_at) : "07:00", ends_at: w ? hhmm(w.ends_at) : "14:00", enabled: Boolean(w) || workdays.length === 0 };
  }));
  const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Jornada laboral</CardTitle>
        <CardDescription>Horario de entrada y salida de cada día. Nunca se agendarán citas fuera de esta jornada.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {rows.map((r, i) => (
          <div key={r.weekday} className={cn("grid grid-cols-[1fr_auto] items-center gap-3 rounded-xl border border-border p-3 sm:grid-cols-[140px_1fr_1fr]", !r.enabled && "bg-slate-50")}>
            <label className="flex items-center gap-3 font-medium">
              <Switch checked={r.enabled} onCheckedChange={(v) => update(i, { enabled: v })} aria-label={`Laboro el ${WEEKDAYS[i].label}`} />
              {WEEKDAYS[i].label}
            </label>
            <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-2">
              <Input type="time" step={300} value={r.starts_at} disabled={!r.enabled} onChange={(e) => update(i, { starts_at: e.target.value })} aria-label={`Entrada ${WEEKDAYS[i].label}`} />
              <Input type="time" step={300} value={r.ends_at} disabled={!r.enabled} onChange={(e) => update(i, { ends_at: e.target.value })} aria-label={`Salida ${WEEKDAYS[i].label}`} />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-2">
          <Button loading={pending} onClick={() => onSave(rows)}>Guardar jornada</Button>
          <Button variant="ghost" onClick={() => setRows((r) => r.map((x) => ({ ...x, starts_at: r[0].starts_at, ends_at: r[0].ends_at, enabled: x.enabled })))}>
            <CopyCheck /> Copiar horario del lunes a todos
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function BlockForm({ block, groups, subjects, pending, onSave, onDelete }: {
  block: Partial<ScheduleBlock> & { weekday: number; starts_at: string; ends_at: string };
  groups: Props["groups"]; subjects: Props["subjects"]; pending: boolean;
  onSave: (b: { id?: string; weekday: number; starts_at: string; ends_at: string; kind: "class" | "admin"; group_id: string | null; subject_id: string | null; label?: string }) => void;
  onDelete?: () => void;
}) {
  const [b, setB] = useState({ kind: "class" as "class" | "admin", group_id: null as string | null, subject_id: null as string | null, ...block, label: block.label ?? "" });
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
        {([["class", "Frente a grupo", Users], ["admin", "Administrativa", Briefcase]] as const).map(([k, l, I]) => (
          <button key={k} type="button" role="radio" aria-checked={b.kind === k} onClick={() => setB({ ...b, kind: k })}
            className={cn("flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold", b.kind === k ? "border-brand bg-brand-50 text-brand-700" : "border-border")}>
            <I className="size-4" /> {l}
          </button>
        ))}
      </div>
      <Field label="Día" htmlFor="b-day">
        <Select id="b-day" value={b.weekday} onChange={(e) => setB({ ...b, weekday: Number(e.target.value) })}>
          {WEEKDAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Inicio" htmlFor="b-start"><Input id="b-start" type="time" step={300} value={b.starts_at} onChange={(e) => setB({ ...b, starts_at: e.target.value })} /></Field>
        <Field label="Fin" htmlFor="b-end"><Input id="b-end" type="time" step={300} value={b.ends_at} onChange={(e) => setB({ ...b, ends_at: e.target.value })} /></Field>
      </div>
      {b.kind === "class" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Grupo" htmlFor="b-group" optional>
            <Select id="b-group" value={b.group_id ?? ""} onChange={(e) => setB({ ...b, group_id: e.target.value || null })}>
              <option value="">—</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </Select>
          </Field>
          <Field label="Asignatura" htmlFor="b-subject" optional>
            <Select id="b-subject" value={b.subject_id ?? ""} onChange={(e) => setB({ ...b, subject_id: e.target.value || null })}>
              <option value="">—</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </div>
      )}
      <Field label="Nota" htmlFor="b-label" optional>
        <Input id="b-label" value={b.label} maxLength={80} onChange={(e) => setB({ ...b, label: e.target.value })} placeholder={b.kind === "admin" ? "Ej. Planeación, guardia, academia" : "Ej. Laboratorio"} />
      </Field>
      <div className="flex gap-2 pt-1">
        {onDelete && <Button variant="danger-soft" onClick={onDelete} disabled={pending}><Trash2 /> Eliminar</Button>}
        <Button className="flex-1" loading={pending} onClick={() => onSave({ id: b.id, weekday: b.weekday, starts_at: b.starts_at, ends_at: b.ends_at, kind: b.kind, group_id: b.group_id ?? null, subject_id: b.subject_id ?? null, label: b.label })}>
          Guardar
        </Button>
      </div>
    </div>
  );
}

function FreeWindowForm({ weekday, window: win, teacher, pending, validate, onEnable, onRegisterBlock }: {
  weekday: number; window: Interval; teacher: Teacher; pending: boolean;
  validate: (c: { weekday: number; starts_at: string; ends_at: string }) => ReturnType<typeof validateOfficeHour>;
  onEnable: (o: { weekday: number; starts_at: string; ends_at: string; location?: string }) => void;
  onRegisterBlock: (s: string, e: string) => void;
}) {
  const [s, setS] = useState(fromMinutes(win.start));
  const [e, setE] = useState(fromMinutes(win.end));
  const [location, setLocation] = useState("");
  const issue = validate({ weekday, starts_at: s, ends_at: e });
  const count = slotsIn({ start: toMinutes(s), end: toMinutes(e) }, teacher.slot_minutes);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Desde" htmlFor="fw-s"><Input id="fw-s" type="time" step={300} value={s} onChange={(ev) => setS(ev.target.value)} /></Field>
        <Field label="Hasta" htmlFor="fw-e"><Input id="fw-e" type="time" step={300} value={e} onChange={(ev) => setE(ev.target.value)} /></Field>
      </div>
      <Field label="Lugar de atención" htmlFor="fw-l" optional hint={`Si lo dejas vacío se usará: ${teacher.default_location ?? "el lugar predeterminado de la escuela"}.`}>
        <Input id="fw-l" value={location} maxLength={120} onChange={(ev) => setLocation(ev.target.value)} />
      </Field>
      {issue ? (
        <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{OFFICE_HOUR_MESSAGES[issue]}</p>
      ) : (
        <p className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800"><Info className="mt-0.5 size-4 shrink-0" />Se ofrecerán {count} cita(s) de {teacher.slot_minutes} minutos cada {WEEKDAYS.find((w) => w.value === weekday)?.label.toLowerCase()}.</p>
      )}
      <Button size="lg" block variant="success" disabled={!!issue || count === 0} loading={pending}
        onClick={() => onEnable({ weekday, starts_at: s, ends_at: e, location: location || undefined })}>
        <Sparkles /> Habilitar para atención a familias
      </Button>
      <Button size="lg" block variant="outline" onClick={() => onRegisterBlock(s, e)}>Registrar como clase u hora administrativa</Button>
    </div>
  );
}
