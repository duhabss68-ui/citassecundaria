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
          <Field label="Código de vinculación" htmlFor="code" error={errors.code} hint="Viene en el papel que te entregó la escuela. Mayúsculas y guiones no importan.">
            <Input id="code" name="code" autoCapitalize="characters" autoComplete="off" maxLength={9} required aria-invalid={!!errors.code} autoFocus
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
