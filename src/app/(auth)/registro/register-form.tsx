"use client";
import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { ActionForm } from "@/components/app/form-action";
import { PasswordInput } from "@/components/app/password-input";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { signUp } from "../actions";

export function RegisterForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div className="mt-8 rounded-2xl bg-emerald-50 p-6 text-center ring-1 ring-emerald-200 animate-pop">
        <MailCheck className="mx-auto size-10 text-emerald-600" />
        <h2 className="mt-3 text-lg font-semibold text-emerald-900">¡Revisa tu correo!</h2>
        <p className="mt-1 text-sm text-emerald-800">Te enviamos un enlace para confirmar tu cuenta. Si no lo ves, revisa la carpeta de correo no deseado.</p>
      </div>
    );
  }
  return (
    <ActionForm action={signUp} className="mt-6" onSuccess={() => setSent(true)}>
      {({ pending, errors }) => (
        <>
          <div aria-hidden className="absolute -left-[9999px]">
            <label>No llenar <input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <Field label="Nombre completo" htmlFor="full_name" error={errors.full_name}>
            <Input id="full_name" name="full_name" autoComplete="name" required aria-invalid={!!errors.full_name} placeholder="Como aparece en tu identificación" />
          </Field>
          <Field label="Correo electrónico" htmlFor="email" error={errors.email}>
            <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required aria-invalid={!!errors.email} />
          </Field>
          <Field label="Teléfono celular" htmlFor="phone" optional hint="Para avisos importantes de tus citas." error={errors.phone}>
            <Input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" aria-invalid={!!errors.phone} placeholder="55 1234 5678" />
          </Field>
          <Field label="Contraseña" htmlFor="password" hint="Mínimo 8 caracteres, con letras y números." error={errors.password}>
            <PasswordInput id="password" name="password" autoComplete="new-password" required aria-invalid={!!errors.password} />
          </Field>
          <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 text-sm">
            <Checkbox name="privacy" required aria-invalid={!!errors.privacy} className="mt-0.5" />
            <span>
              He leído y acepto el <Link href="/privacidad" target="_blank" className="font-semibold text-brand underline-offset-4 hover:underline">aviso de privacidad</Link>.
              Entiendo que la escuela verificará mi relación con el estudiante.
              {errors.privacy && <span role="alert" className="mt-1 block text-rose-600">{errors.privacy}</span>}
            </span>
          </label>
          <Button type="submit" size="lg" block loading={pending}>Crear cuenta</Button>
        </>
      )}
    </ActionForm>
  );
}
