"use client";
import { useState } from "react";
import { Camera } from "lucide-react";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { Switch } from "@/components/ui/misc";
import { updateProfile, uploadAvatar } from "./actions";
import { addAssignment } from "../docente/actions";

export function ProfileForm({ fullName, phone, notifyEmail, notifyWhatsapp }: { fullName: string; phone: string; notifyEmail: boolean; notifyWhatsapp: boolean }) {
  const [email, setEmail] = useState(notifyEmail);
  const [wa, setWa] = useState(notifyWhatsapp);
  return (
    <ActionForm action={updateProfile}>
      {({ pending, errors }) => (
        <>
          <Field label="Nombre completo" htmlFor="full_name" error={errors.full_name}><Input id="full_name" name="full_name" defaultValue={fullName} required /></Field>
          <Field label="Teléfono celular" htmlFor="phone" optional error={errors.phone}><Input id="phone" name="phone" type="tel" defaultValue={phone} /></Field>
          <div className="space-y-2 rounded-xl bg-slate-50 p-4">
            <label className="flex items-center justify-between gap-4 text-sm"><span><span className="block font-medium">Avisos por correo</span><span className="text-muted">Confirmaciones, cambios y recordatorios.</span></span>
              <Switch checked={email} onCheckedChange={setEmail} aria-label="Avisos por correo" /></label>
            {email && <input type="hidden" name="notify_email" value="on" />}
            <label className="flex items-center justify-between gap-4 pt-2 text-sm"><span><span className="block font-medium">Avisos por WhatsApp</span><span className="text-muted">Disponible cuando la escuela active este canal.</span></span>
              <Switch checked={wa} onCheckedChange={setWa} aria-label="Avisos por WhatsApp" /></label>
            {wa && <input type="hidden" name="notify_whatsapp" value="on" />}
          </div>
          <Button type="submit" loading={pending} className="self-start">Guardar cambios</Button>
        </>
      )}
    </ActionForm>
  );
}

export function AvatarForm() {
  return (
    <ActionForm action={uploadAvatar} resetOnSuccess>
      {({ pending }) => (
        <>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 text-sm font-medium text-muted hover:bg-slate-50">
            <Camera className="size-4" /> Elegir fotografía (opcional)
            <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
          </label>
          {pending && <p className="text-center text-xs text-muted">Subiendo…</p>}
        </>
      )}
    </ActionForm>
  );
}

export function AssignmentForm({ groups, subjects }: { groups: { id: string; label: string }[]; subjects: { id: string; name: string }[] }) {
  return (
    <ActionForm action={addAssignment} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
      {({ pending, errors }) => (
        <>
          <Field label="Grupo" htmlFor="group_id" error={errors.group_id}>
            <Select id="group_id" name="group_id" defaultValue=""><option value="" disabled>Selecciona…</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select>
          </Field>
          <Field label="Asignatura" htmlFor="subject_id" error={errors.subject_id}>
            <Select id="subject_id" name="subject_id" defaultValue=""><option value="" disabled>Selecciona…</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
          </Field>
          <label className="flex h-12 items-center gap-2 text-sm"><Checkbox name="is_tutor" /> Tutor(a)</label>
          <Button type="submit" loading={pending}>Agregar</Button>
        </>
      )}
    </ActionForm>
  );
}
