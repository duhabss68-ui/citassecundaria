"use client";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { saveAnnouncement } from "../actions";

export function AnnouncementForm() {
  return (
    <ActionForm action={saveAnnouncement} resetOnSuccess>
      {({ pending, errors }) => (<>
        <Field label="Título" htmlFor="an-t" error={errors.title}><Input id="an-t" name="title" required maxLength={120} /></Field>
        <Field label="Mensaje" htmlFor="an-b" error={errors.body}><Textarea id="an-b" name="body" required maxLength={4000} className="min-h-36" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Dirigido a" htmlFor="an-a"><Select id="an-a" name="audience" defaultValue="all"><option value="all">Toda la comunidad</option><option value="guardians">Familias</option><option value="teachers">Docentes</option></Select></Field>
          <Field label="Vence" htmlFor="an-e" optional><Input id="an-e" name="expires_at" type="date" /></Field>
        </div>
        <label className="flex items-center gap-2.5 text-sm"><Checkbox name="pinned" /> Fijar al inicio</label>
        <Button type="submit" loading={pending}>Publicar aviso</Button>
      </>)}
    </ActionForm>
  );
}
