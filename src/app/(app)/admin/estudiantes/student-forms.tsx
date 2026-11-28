"use client";
import { useState } from "react";
import { Pencil, Plus, Upload } from "lucide-react";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { importStudents, saveStudent } from "../actions";

export function StudentDialog({ groups, student }: { groups: { id: string; label: string }[]; student?: { id: string; full_name: string; enrollment_code: string | null; group_id?: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{student ? <Button variant="ghost" size="icon" aria-label="Editar"><Pencil /></Button> : <Button><Plus /> Agregar estudiante</Button>}</DialogTrigger>
      <DialogContent title={student ? "Editar estudiante" : "Agregar estudiante"} description="Se genera automáticamente un código de vinculación para la familia.">
        <ActionForm action={saveStudent} onSuccess={() => setOpen(false)}>
          {({ pending, errors }) => (
            <>
              {student && <input type="hidden" name="id" value={student.id} />}
              <Field label="Nombre completo" htmlFor="s-name" error={errors.full_name}><Input id="s-name" name="full_name" defaultValue={student?.full_name} required /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Grupo" htmlFor="s-group" error={errors.group_id}>
                  <Select id="s-group" name="group_id" defaultValue={student?.group_id ?? ""} required><option value="" disabled>Selecciona…</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select>
                </Field>
                <Field label="Matrícula" htmlFor="s-mat" optional error={errors.enrollment_code}><Input id="s-mat" name="enrollment_code" defaultValue={student?.enrollment_code ?? ""} /></Field>
              </div>
              <Button type="submit" size="lg" loading={pending}>Guardar</Button>
            </>
          )}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

export function ImportStudents() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline"><Upload /> Importar</Button></DialogTrigger>
      <DialogContent title="Importar estudiantes" description="Archivo .xlsx o .csv con columnas: Nombre, Grado (1-3), Grupo (A, B…), Matrícula (opcional). La primera fila son encabezados. Si el estudiante ya existe (misma matrícula o nombre), sólo se actualiza su grupo.">
        <ActionForm action={importStudents} onSuccess={() => setOpen(false)}>
          {({ pending }) => (
            <>
              <Button asChild variant="link" className="self-start"><a href="/api/reportes/plantilla-estudiantes">Descargar plantilla</a></Button>
              <Field label="Archivo" htmlFor="st-file"><Input id="st-file" type="file" name="file" accept=".xlsx,.csv" required className="h-auto py-2.5" /></Field>
              <Button type="submit" size="lg" loading={pending}>Importar</Button>
            </>
          )}
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
