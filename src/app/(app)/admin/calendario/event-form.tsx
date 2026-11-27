"use client";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { CALENDAR_KIND } from "@/lib/constants";
import { saveCalendarEvent } from "../actions";

export function CalendarEventForm() {
  return (
    <ActionForm action={saveCalendarEvent} resetOnSuccess>
      {({ pending, errors }) => (<>
        <Field label="Título" htmlFor="ev-title" error={errors.title}><Input id="ev-title" name="title" required placeholder="Ej. Consejo Técnico Escolar" /></Field>
        <Field label="Tipo" htmlFor="ev-kind"><Select id="ev-kind" name="kind" defaultValue="suspension">{Object.entries(CALENDAR_KIND).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde" htmlFor="ev-s" error={errors.starts_on}><Input id="ev-s" name="starts_on" type="date" required /></Field>
          <Field label="Hasta" htmlFor="ev-e" optional error={errors.ends_on}><Input id="ev-e" name="ends_on" type="date" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hora inicio" htmlFor="ev-hs" optional><Input id="ev-hs" name="starts_at" type="time" step={300} /></Field>
          <Field label="Hora fin" htmlFor="ev-he" optional error={errors.ends_at}><Input id="ev-he" name="ends_at" type="time" step={300} /></Field>
        </div>
        <p className="-mt-2 text-xs text-muted">Deja las horas vacías si aplica todo el día.</p>
        <label className="flex items-center gap-2.5 text-sm"><Checkbox name="blocks_appointments" defaultChecked /> Bloquear citas durante este evento</label>
        <Field label="Descripción" htmlFor="ev-d" optional><Textarea id="ev-d" name="description" maxLength={500} /></Field>
        <Button type="submit" loading={pending}>Guardar evento</Button>
      </>)}
    </ActionForm>
  );
}
