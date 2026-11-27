"use client";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { saveGroup, saveSubject } from "../actions";

export function GroupForm({ grades }: { grades: { id: string; name: string }[] }) {
  return (
    <ActionForm action={saveGroup} resetOnSuccess className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_90px_140px_auto]">
      {({ pending, errors }) => (<>
        <Select name="grade_id" defaultValue="" aria-label="Grado" className="h-10"><option value="" disabled>Grado…</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
        <Input name="name" placeholder="A" maxLength={3} aria-label="Grupo" aria-invalid={!!errors.name} className="h-10 uppercase" />
        <Select name="shift" defaultValue="matutino" aria-label="Turno" className="h-10"><option value="matutino">Matutino</option><option value="vespertino">Vespertino</option></Select>
        <Button type="submit" loading={pending}>Agregar grupo</Button>
      </>)}
    </ActionForm>
  );
}

export function SubjectForm() {
  return (
    <ActionForm action={saveSubject} resetOnSuccess className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_64px_auto]">
      {({ pending }) => (<>
        <Input name="name" placeholder="Nueva asignatura" aria-label="Asignatura" className="h-10" />
        <input type="color" name="color" defaultValue="#2563EB" aria-label="Color" className="h-10 w-full cursor-pointer rounded-xl border border-border bg-white p-1" />
        <Button type="submit" loading={pending}>Agregar</Button>
      </>)}
    </ActionForm>
  );
}
