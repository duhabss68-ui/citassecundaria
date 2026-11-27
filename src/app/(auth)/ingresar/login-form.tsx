"use client";
import Link from "next/link";
import { useTransition } from "react";
import { GraduationCap, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { ActionForm } from "@/components/app/form-action";
import { PasswordInput } from "@/components/app/password-input";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { signIn, demoSignIn } from "../actions";

export function LoginForm({ next, demo }: { next: string; demo: boolean }) {
  const [pending, start] = useTransition();
  return (
    <>
      <ActionForm action={signIn} className="mt-8">
        {({ pending: sending, errors }) => (
          <>
            <input type="hidden" name="next" value={next} />
            <Field label="Correo electrónico" htmlFor="email" error={errors.email}>
              <Input id="email" name="email" type="email" autoComplete="email" inputMode="email" required aria-invalid={!!errors.email} placeholder="nombre@correo.com" />
            </Field>
            <Field label="Contraseña" htmlFor="password" error={errors.password}>
              <PasswordInput id="password" name="password" autoComplete="current-password" required aria-invalid={!!errors.password} />
            </Field>
            <div className="-mt-1 text-right">
              <Link href="/recuperar" className="text-sm font-medium text-brand hover:underline">¿Olvidaste tu contraseña?</Link>
            </div>
            <Button type="submit" size="lg" block loading={sending}>Ingresar</Button>
          </>
        )}
      </ActionForm>
      <p className="mt-6 text-center text-[15px] text-muted">
        ¿Eres madre, padre o tutor y aún no tienes cuenta?{" "}
        <Link href="/registro" className="font-semibold text-brand hover:underline">Regístrate</Link>
      </p>

      {demo && (
        <div className="mt-8 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-4">
          <p className="text-sm font-semibold text-amber-900">Modo demostración</p>
          <p className="mb-3 text-xs text-amber-800">Explora la plataforma con datos ficticios.</p>
          <div className="grid grid-cols-3 gap-2">
            {([
              ["guardian", "Familia", Users],
              ["teacher", "Docente", GraduationCap],
              ["admin", "Dirección", ShieldCheck],
            ] as const).map(([role, label, Icon]) => (
              <Button key={role} variant="outline" size="sm" disabled={pending}
                onClick={() => start(async () => { const r = await demoSignIn(role); if (r && !r.ok) toast.error(r.error); })}>
                <Icon /> {label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
