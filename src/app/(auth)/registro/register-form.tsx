"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/form";
import { RELATIONSHIPS } from "@/lib/constants";
import { checkFamilyCode, registerFamily } from "../actions";

type Student = { first_name: string; group: string | null; grade: number | null };

export const pinProps = {
  type: "password", inputMode: "numeric", pattern: "[0-9]*", maxLength: 6,
  className: "h-14 text-center font-mono text-2xl tracking-[0.4em]", placeholder: "••••••",
} as const;

export function RegisterForm({ initialCode }: { initialCode: string }) {
  const [step, setStep] = useState<{ code: string; student: Student } | null>(null);
  const [typed, setTyped] = useState(initialCode);

  if (!step) {
    return (
      <ActionForm action={checkFamilyCode} className="mt-7"
        onSuccess={(r) => { if (r.ok && r.data) setStep({ code: typed, student: r.data }); }}>
        {({ pending, errors }) => (
          <>
            <Field label="Código del papel de la escuela" htmlFor="code" error={errors.code}
              hint="Son 8 letras y números. Si escaneaste el QR, ya viene escrito.">
              <Input id="code" name="code" defaultValue={initialCode} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" autoComplete="off" maxLength={9} required
                aria-invalid={!!errors.code} autoFocus={!initialCode}
                className="h-14 text-center font-mono text-2xl uppercase tracking-[0.3em]" placeholder="XXXX0000" />
            </Field>
            <Button type="submit" size="xl" block loading={pending}>Continuar</Button>
          </>
        )}
      </ActionForm>
    );
  }

  const { student } = step;
  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 rounded-xl border border-line bg-mint-soft p-4">
        <CheckCircle2 className="size-7 shrink-0 text-mint-dark" />
        <p className="text-[16px] text-ink">
          Código correcto: <strong>{student.first_name}</strong>
          {student.grade ? <> · {student.grade}° {student.group}</> : null}
        </p>
      </div>
      <ActionForm action={registerFamily} className="mt-6">
        {({ pending, errors }) => (
          <>
            <input type="hidden" name="code" value={step.code} />
            <div aria-hidden className="absolute -left-[9999px]">
              <label>No llenar <input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>
            <Field label="Tu nombre y apellidos" htmlFor="full_name" error={errors.full_name}>
              <Input id="full_name" name="full_name" autoComplete="name" required autoFocus aria-invalid={!!errors.full_name} />
            </Field>
            <Field label={`¿Qué eres de ${student.first_name}?`} htmlFor="relationship" error={errors.relationship}>
              <Select id="relationship" name="relationship" defaultValue="" required aria-invalid={!!errors.relationship}>
                <option value="" disabled>Elige una opción</option>
                {RELATIONSHIPS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </Field>
            <Field label="Tu número de celular" htmlFor="phone" hint="Con él vas a entrar. 10 números." error={errors.phone}>
              <Input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required maxLength={14}
                aria-invalid={!!errors.phone} className="h-14 text-xl tracking-wider" placeholder="3312345678" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Crea un NIP" htmlFor="pin" hint="6 números fáciles de recordar para ti" error={errors.pin}>
                <Input id="pin" name="pin" required autoComplete="new-password" aria-invalid={!!errors.pin} {...pinProps} />
              </Field>
              <Field label="Repite el NIP" htmlFor="pin_confirm" error={errors.pin_confirm}>
                <Input id="pin_confirm" name="pin_confirm" required autoComplete="new-password" aria-invalid={!!errors.pin_confirm} {...pinProps} />
              </Field>
            </div>
            <Field label="Correo electrónico" htmlFor="email" optional hint="Sólo si quieres recibir los avisos también por correo." error={errors.email}>
              <Input id="email" name="email" type="email" inputMode="email" autoComplete="email" aria-invalid={!!errors.email} />
            </Field>
            <label className="flex items-start gap-3 rounded-xl border border-line bg-ice p-3.5 text-[15px]">
              <Checkbox name="privacy" required aria-invalid={!!errors.privacy} className="mt-0.5" />
              <span>
                Acepto el <Link href="/privacidad" target="_blank" className="font-semibold text-ink underline underline-offset-4">aviso de privacidad</Link>.
                {errors.privacy && <span role="alert" className="mt-1 block text-[#c2255c]">{errors.privacy}</span>}
              </span>
            </label>
            <Button type="submit" size="xl" block loading={pending}>Entrar a Severo Conecta</Button>
            <button type="button" onClick={() => setStep(null)} className="inline-flex items-center justify-center gap-1.5 text-[15px] font-medium text-muted hover:text-ink">
              <ArrowLeft className="size-4" /> Usar otro código
            </button>
          </>
        )}
      </ActionForm>
    </div>
  );
}
