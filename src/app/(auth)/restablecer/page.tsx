"use client";
import { ActionForm } from "@/components/app/form-action";
import { PasswordInput } from "@/components/app/password-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { updatePassword } from "../actions";

export default function ResetPage() {
  return (
    <>
      <h1 className="font-display text-[32px] font-bold leading-tight text-ink">Crea una nueva contraseña</h1>
      <p className="mt-1.5 text-[16px] font-semibold text-ink/75">Elige una contraseña segura que no uses en otros sitios.</p>
      <ActionForm action={updatePassword} className="mt-8" redirectTo="/inicio">
        {({ pending, errors }) => (
          <>
            <Field label="Nueva contraseña" htmlFor="password" hint="Mínimo 8 caracteres, con letras y números." error={errors.password}>
              <PasswordInput id="password" name="password" autoComplete="new-password" required aria-invalid={!!errors.password} />
            </Field>
            <Field label="Confirma la contraseña" htmlFor="confirm" error={errors.confirm}>
              <PasswordInput id="confirm" name="confirm" autoComplete="new-password" required aria-invalid={!!errors.confirm} />
            </Field>
            <Button type="submit" size="lg" block loading={pending}>Guardar contraseña</Button>
          </>
        )}
      </ActionForm>
    </>
  );
}
