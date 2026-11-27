"use client";
import { useState } from "react";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Switch } from "@/components/ui/misc";
import { addBlackout } from "../actions";

export function BlackoutForm({ today }: { today: string }) {
  const [allDay, setAllDay] = useState(true);
  return (
    <ActionForm action={addBlackout} resetOnSuccess>
      {({ pending, errors }) => (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Desde" htmlFor="from" error={errors.from}><Input id="from" name="from" type="date" min={today} defaultValue={today} required /></Field>
            <Field label="Hasta" htmlFor="to" error={errors.to}><Input id="to" name="to" type="date" min={today} /></Field>
          </div>
          <label className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-sm font-medium">
            Todo el día <Switch checked={allDay} onCheckedChange={setAllDay} aria-label="Todo el día" />
          </label>
          {allDay ? <input type="hidden" name="allDay" value="on" /> : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Hora inicial" htmlFor="start" error={errors.start}><Input id="start" name="start" type="time" step={300} defaultValue="09:00" /></Field>
              <Field label="Hora final" htmlFor="end" error={errors.end}><Input id="end" name="end" type="time" step={300} defaultValue="10:00" /></Field>
            </div>
          )}
          <Field label="Motivo" htmlFor="reason" optional hint="Sólo lo ves tú y la dirección."><Input id="reason" name="reason" maxLength={160} placeholder="Ej. Curso de actualización" /></Field>
          <Button type="submit" loading={pending}>Bloquear</Button>
        </>
      )}
    </ActionForm>
  );
}
