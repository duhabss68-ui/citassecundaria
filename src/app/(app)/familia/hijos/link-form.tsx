"use client";
import { ActionForm } from "@/components/app/form-action";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { RELATIONSHIPS } from "@/lib/constants";
import { requestLink } from "../actions";

export function LinkForm() {
  return (
    <ActionForm action={requestLink} resetOnSuccess>
      {({ pending, errors }) => (
        <>
          <Field label="CURP del estudiante" htmlFor="curp" error={errors.curp} hint="18 caracteres, la encuentras en su acta o boleta.">
            <Input id="curp" name="curp" autoCapitalize="characters" autoComplete="off" maxLength={18} required aria-invalid={!!errors.curp}
              className="font-mono uppercase tracking-wider" placeholder="ABCD123456HDFRRR09" />
          </Field>
          <Field label="Código de vinculación" htmlFor="code" error={errors.code}>
            <Input id="code" name="code" autoCapitalize="characters" autoComplete="off" maxLength={9} required aria-invalid={!!errors.code}
              className="font-mono text-lg uppercase tracking-[0.3em]" placeholder="XXXX0000" />
          </Field>
          <Field label="Parentesco" htmlFor="relationship" error={errors.relationship}>
            <Select id="relationship" name="relationship" defaultValue="" required>
              <option value="" disabled>Selecciona…</option>
              {RELATIONSHIPS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </Select>
          </Field>
          <Button type="submit" size="lg" block loading={pending}>Enviar solicitud</Button>
          <p className="text-xs text-muted">Por seguridad, después de 5 intentos fallidos deberás esperar una hora.</p>
        </>
      )}
    </ActionForm>
  );
}
