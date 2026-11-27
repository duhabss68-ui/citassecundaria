"use client";
import { useState } from "react";
import { UserPlus, Copy } from "lucide-react";
import { toast } from "sonner";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { createStaff } from "../actions";

export function StaffDialog() {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setLink(null); }}>
      <DialogTrigger asChild><Button><UserPlus /> Registrar personal</Button></DialogTrigger>
      <DialogContent title="Registrar docente o directivo" description="Se creará la cuenta y se generará un enlace personal para que defina su contraseña.">
        {link ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Cuenta creada. Si el correo no llega, comparte este enlace de activación (válido por 24 h, de un solo uso):</p>
            <div className="flex gap-2"><Input readOnly value={link} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button variant="outline" size="icon" aria-label="Copiar" onClick={() => { navigator.clipboard.writeText(link); toast.success("Enlace copiado."); }}><Copy /></Button></div>
            <Button block onClick={() => setLink(null)}>Registrar otra persona</Button>
          </div>
        ) : (
          <ActionForm action={createStaff} onSuccess={(r) => r.ok && r.data?.link && setLink(r.data.link)}>
            {({ pending, errors }) => (
              <>
                <div className="grid grid-cols-[110px_1fr] gap-3">
                  <Field label="Tratamiento" htmlFor="st-title"><Select id="st-title" name="title" defaultValue="Profr.">{["Profr.", "Profra.", "Mtro.", "Mtra.", "Lic.", "Ing.", "Dr.", "Dra."].map((t) => <option key={t}>{t}</option>)}</Select></Field>
                  <Field label="Nombre completo" htmlFor="st-name" error={errors.full_name}><Input id="st-name" name="full_name" required /></Field>
                </div>
                <Field label="Correo institucional" htmlFor="st-email" error={errors.email}><Input id="st-email" name="email" type="email" required /></Field>
                <Field label="Perfil" htmlFor="st-role"><Select id="st-role" name="role" defaultValue="teacher"><option value="teacher">Docente</option><option value="admin">Dirección / administración</option></Select></Field>
                <Button type="submit" size="lg" loading={pending}>Crear cuenta</Button>
              </>
            )}
          </ActionForm>
        )}
      </DialogContent>
    </Dialog>
  );
}
