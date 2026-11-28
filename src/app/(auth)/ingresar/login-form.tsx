"use client";
import Link from "next/link";
import { useTransition } from "react";
import { GraduationCap, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { ActionForm } from "@/components/app/form-action";
import { PasswordInput } from "@/components/app/password-input";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { signIn, signInFamily, demoSignIn } from "../actions";
import { pinProps } from "../registro/register-form";

export function LoginForm({ next, demo, staff }: { next: string; demo: boolean; staff: boolean }) {
  const [pending, start] = useTransition();
  return (
    <>
      {staff ? (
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
                  <Link href="/recuperar" className="text-sm font-medium text-ink hover:underline">¿Olvidaste tu contraseña?</Link>
                </div>
                <Button type="submit" size="lg" block loading={sending}>Ingresar</Button>
              </>
            )}
          </ActionForm>
          <p className="mt-6 text-center text-[15px] text-muted">
            ¿Eres mamá, papá o tutor? <Link href={`/ingresar?next=${encodeURIComponent(next)}`} className="font-semibold text-ink underline underline-offset-4">Entra con tu celular</Link>
          </p>
        </>
      ) : (
        <>
          <ActionForm action={signInFamily} className="mt-8">
            {({ pending: sending, errors }) => (
              <>
                <input type="hidden" name="next" value={next} />
                <Field label="Tu número de celular" htmlFor="phone" error={errors.phone}>
                  <Input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={14} autoFocus
                    aria-invalid={!!errors.phone} className="h-14 text-xl tracking-wider" placeholder="3312345678" />
                </Field>
                <Field label="Tu NIP" htmlFor="pin" hint="Los 6 números que elegiste." error={errors.pin}>
                  <Input id="pin" name="pin" required autoComplete="current-password" aria-invalid={!!errors.pin} {...pinProps} />
                </Field>
                <Button type="submit" size="xl" block loading={sending}>Entrar</Button>
              </>
            )}
          </ActionForm>
          <div className="mt-6 rounded-xl border border-line bg-ice p-4 text-[15px] text-ink">
            <p><strong>¿Es tu primera vez?</strong> Escanea el QR del papel que te dio la escuela, o <Link href="/registro" className="font-semibold underline underline-offset-4">escribe tu código aquí</Link>.</p>
            <p className="mt-2 text-muted">¿Olvidaste tu NIP? Pide uno nuevo en la dirección de la escuela.</p>
          </div>
          <p className="mt-6 text-center text-[14px] text-muted">
            <Link href={`/ingresar?correo=1&next=${encodeURIComponent(next)}`} className="underline underline-offset-4 hover:text-ink">Soy docente o directivo</Link>
          </p>
        </>
      )}

      {demo && (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-sun-soft p-4">
          <p className="text-sm font-semibold text-ink">Modo demostración</p>
          <p className="mb-3 text-xs text-ink">Explora la plataforma con datos ficticios.</p>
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
