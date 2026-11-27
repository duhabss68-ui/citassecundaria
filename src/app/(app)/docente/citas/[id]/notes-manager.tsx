"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Handshake, ListChecks, Lock, Trash2, CheckCircle2, Circle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { addNote, deleteNote, toggleCommitment } from "@/lib/appointment-actions";
import { formatDate } from "@/lib/datetime";
import type { AppointmentNote, NoteKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const KINDS: Record<NoteKind, { label: string; icon: typeof Handshake; hint: string }> = {
  agreement: { label: "Acuerdo", icon: Handshake, hint: "Lo que se decidió en la reunión." },
  commitment: { label: "Compromiso", icon: ListChecks, hint: "Una tarea con fecha de seguimiento." },
  private: { label: "Observación privada", icon: Lock, hint: "Sólo tú puedes verla. Nunca se comparte." },
};

export function NotesManager({ appointmentId, notes }: { appointmentId: string; notes: AppointmentNote[] }) {
  const [kind, setKind] = useState<NoteKind>("agreement");
  const [body, setBody] = useState("");
  const [shared, setShared] = useState(true);
  const [dueOn, setDueOn] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, reset?: boolean) => start(async () => {
    const r = await fn();
    if (r.ok) { toast.success(r.message ?? "Listo."); if (reset) { setBody(""); setDueOn(""); } router.refresh(); } else toast.error(r.error);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Acuerdos, compromisos y observaciones</CardTitle>
        <CardDescription>Decide qué compartir con la familia. Las observaciones privadas nunca son visibles para ella ni para la dirección.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {notes.length > 0 && (
          <ul className="space-y-2">
            {notes.map((n) => {
              const K = KINDS[n.kind];
              return (
                <li key={n.id} className={cn("flex gap-3 rounded-xl border p-3.5", n.kind === "private" ? "border-slate-200 bg-slate-50" : "border-border")}>
                  {n.kind === "commitment" ? (
                    <button onClick={() => run(() => toggleCommitment(n.id, !n.completed_at))} aria-label={n.completed_at ? "Marcar como pendiente" : "Marcar como cumplido"} className="mt-0.5">
                      {n.completed_at ? <CheckCircle2 className="size-5 text-emerald-600" /> : <Circle className="size-5 text-amber-500" />}
                    </button>
                  ) : <K.icon className="mt-0.5 size-5 text-muted" />}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      {K.label}
                      {n.kind !== "private" && (n.shared_with_guardian
                        ? <span className="inline-flex items-center gap-1 normal-case text-emerald-700"><Eye className="size-3" /> Compartido</span>
                        : <span className="inline-flex items-center gap-1 normal-case"><EyeOff className="size-3" /> No compartido</span>)}
                      {n.due_on && <span className="normal-case">· vence {formatDate(n.due_on + "T18:00:00Z")}</span>}
                    </p>
                    <p className={cn("mt-1 whitespace-pre-line", n.completed_at && "text-muted line-through")}>{n.body}</p>
                  </div>
                  <button onClick={() => confirm("¿Eliminar este registro?") && run(() => deleteNote(n.id))} className="self-start rounded-lg p-1.5 text-muted hover:bg-rose-50 hover:text-rose-600" aria-label="Eliminar">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="rounded-2xl bg-slate-50 p-4">
          <div className="mb-3 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Tipo de registro">
            {(Object.keys(KINDS) as NoteKind[]).map((k) => {
              const K = KINDS[k];
              return (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                  className={cn("flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold sm:flex-row sm:justify-center sm:text-sm",
                    kind === k ? "border-brand bg-white text-brand-700 shadow-sm" : "border-transparent text-muted hover:bg-white")}>
                  <K.icon className="size-4" /> {K.label}
                </button>
              );
            })}
          </div>
          <p className="mb-2 text-xs text-muted">{KINDS[kind].hint}</p>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} aria-label="Contenido"
            placeholder={kind === "private" ? "Notas sólo para ti…" : kind === "commitment" ? "Ej. Revisar diariamente la libreta de tareas." : "Ej. Se acordó entregar el proyecto pendiente el viernes."} />
          <div className="mt-3 flex flex-wrap items-end gap-4">
            {kind === "commitment" && (
              <Field label="Fecha de seguimiento" htmlFor="due" optional className="w-44"><Input id="due" type="date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} /></Field>
            )}
            {kind !== "private" && (
              <label className="flex h-12 items-center gap-2.5 text-sm"><Checkbox checked={shared} onChange={(e) => setShared(e.target.checked)} /> Compartir con la familia</label>
            )}
            <Button className="ml-auto" loading={pending} disabled={body.trim().length < 2}
              onClick={() => run(() => addNote({ appointmentId, kind, body, shared, dueOn: dueOn || undefined }), true)}>Guardar</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
