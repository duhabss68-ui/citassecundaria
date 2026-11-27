"use client";
import Link from "next/link";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { requestPasswordReset } from "../actions";

export default function RecoverPage() {
  return (
    <>
      <h1 className="text-[1.75rem] font-bold tracking-tight">Recupera tu contraseña</h1>
      <p className="mt-1.5 text-muted">Escribe tu correo y te enviaremos un enlace seguro para crear una nueva.</p>
      <ActionForm action={requestPasswordReset} className="mt-8" resetOnSuccess>
        {({ pending, errors }) => (
          <>
            <Field label="Correo electrónico" htmlFor="email" error={errors.email}>
              <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} />
            </Field>
            <Button type="submit" size="lg" block loading={pending}>Enviar enlace</Button>
          </>
        )}
      </ActionForm>
      <p className="mt-6 text-center text-[15px]"><Link href="/ingresar" className="font-semibold text-brand hover:underline">Volver a ingresar</Link></p>
    </>
  );
}
