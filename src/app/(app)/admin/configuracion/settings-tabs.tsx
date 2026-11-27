"use client";
import { useState } from "react";
import { Building2, Palette, Scale, CalendarRange, CheckCircle2 } from "lucide-react";
import { ActionForm } from "@/components/app/form-action";
import { ActionButton } from "@/components/app/action-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/misc";
import { formatDate } from "@/lib/datetime";
import type { School, SchoolPolicies } from "@/lib/types";
import { activateCycle, saveCycle, savePolicies, saveSchool, uploadLogo } from "../actions";

/** Contraste WCAG entre un color y blanco, para advertir colores poco legibles. */
function contrastWithWhite(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05);
}

export function SettingsTabs({ school, policy, cycles, logoUrl }: {
  school: School; policy: SchoolPolicies; cycles: { id: string; name: string; starts_on: string; ends_on: string; is_current: boolean }[]; logoUrl: string | null;
}) {
  const [primary, setPrimary] = useState(school.primary_color);
  const [accent, setAccent] = useState(school.accent_color);
  const ratio = contrastWithWhite(primary);
  return (
    <Tabs defaultValue="institucion">
      <TabsList className="mb-6">
        <TabsTrigger value="institucion"><Building2 className="size-4" /> Institución y marca</TabsTrigger>
        <TabsTrigger value="politicas"><Scale className="size-4" /> Políticas</TabsTrigger>
        <TabsTrigger value="ciclos"><CalendarRange className="size-4" /> Ciclos escolares</TabsTrigger>
      </TabsList>

      <TabsContent value="institucion" className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader><CardTitle>Datos institucionales</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={saveSchool}>
              {({ pending, errors }) => (<>
                <Field label="Nombre oficial" htmlFor="sc-name" error={errors.name}><Input id="sc-name" name="name" defaultValue={school.name} required /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nombre corto" htmlFor="sc-short" error={errors.short_name}><Input id="sc-short" name="short_name" defaultValue={school.short_name} required /></Field>
                  <Field label="CCT" htmlFor="sc-cct" optional><Input id="sc-cct" name="cct" defaultValue={school.cct ?? ""} /></Field>
                </div>
                <Field label="Domicilio" htmlFor="sc-addr" optional><Input id="sc-addr" name="address" defaultValue={school.address ?? ""} /></Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Teléfono" htmlFor="sc-phone" optional><Input id="sc-phone" name="phone" defaultValue={school.phone ?? ""} /></Field>
                  <Field label="Correo" htmlFor="sc-email" optional error={errors.email}><Input id="sc-email" name="email" type="email" defaultValue={school.email ?? ""} /></Field>
                </div>
                <fieldset className="rounded-2xl border border-border p-4">
                  <legend className="flex items-center gap-2 px-1 text-sm font-semibold"><Palette className="size-4" /> Colores institucionales</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {([["primary_color", "Color principal", primary, setPrimary], ["accent_color", "Color de acento", accent, setAccent]] as const).map(([name, label, value, set]) => (
                      <label key={name} className="flex items-center gap-3 text-sm font-medium">
                        <input type="color" name={name} value={value} onChange={(e) => set(e.target.value)} className="size-12 cursor-pointer rounded-xl border border-border p-1" />
                        <span>{label}<span className="block font-mono text-xs text-muted">{value.toUpperCase()}</span></span>
                      </label>
                    ))}
                  </div>
                  {ratio < 4.5 && <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800">El color principal tiene contraste {ratio.toFixed(1)}:1 con texto blanco. Para accesibilidad (WCAG AA) se recomienda al menos 4.5:1; elige un tono más oscuro.</p>}
                  <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3" aria-label="Vista previa">
                    <span className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: primary }}>Botón principal</span>
                    <span className="rounded-xl px-4 py-2 text-sm font-semibold text-white" style={{ background: accent }}>Acento</span>
                    <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: `color-mix(in oklab, ${primary} 10%, white)`, color: primary }}>Etiqueta</span>
                  </div>
                </fieldset>
                <Button type="submit" loading={pending} className="self-start">Guardar</Button>
              </>)}
            </ActionForm>
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>Logotipo</CardTitle><CardDescription>PNG, SVG o WEBP con fondo transparente, máximo 1 MB.</CardDescription></CardHeader>
          <CardContent>
            <div className="mb-4 grid h-32 place-items-center rounded-2xl bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logoUrl ? <img src={logoUrl} alt="Logotipo actual" className="max-h-24 object-contain" /> : <span className="text-sm text-muted">Sin logotipo</span>}
            </div>
            <ActionForm action={uploadLogo} resetOnSuccess>
              {({ pending }) => (<>
                <Input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" required className="h-auto py-2.5" aria-label="Archivo de logotipo" />
                <Button type="submit" variant="outline" loading={pending}>Subir logotipo</Button>
              </>)}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="politicas">
        <Card className="max-w-3xl">
          <CardHeader><CardTitle>Políticas generales de atención</CardTitle><CardDescription>Aplican a todos los docentes y se validan en el servidor.</CardDescription></CardHeader>
          <CardContent>
            <ActionForm action={savePolicies}>
              {({ pending, errors }) => (<>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Anticipación mínima (horas)" htmlFor="p1" error={errors.min_notice_hours} hint="Para solicitar una cita."><Input id="p1" name="min_notice_hours" type="number" min={0} max={168} defaultValue={policy.min_notice_hours} /></Field>
                  <Field label="Agenda abierta (días)" htmlFor="p2" error={errors.max_advance_days} hint="Hasta cuándo se puede agendar."><Input id="p2" name="max_advance_days" type="number" min={1} max={120} defaultValue={policy.max_advance_days} /></Field>
                  <Field label="Recordatorio (horas antes)" htmlFor="p3" error={errors.reminder_hours_before}><Input id="p3" name="reminder_hours_before" type="number" min={1} max={96} defaultValue={policy.reminder_hours_before} /></Field>
                  <Field label="Solicitudes pendientes por familia" htmlFor="p4" error={errors.max_pending_per_guardian}><Input id="p4" name="max_pending_per_guardian" type="number" min={1} max={20} defaultValue={policy.max_pending_per_guardian} /></Field>
                  <Field label="Solicitudes por día por familia" htmlFor="p5" error={errors.max_requests_per_day}><Input id="p5" name="max_requests_per_day" type="number" min={1} max={50} defaultValue={policy.max_requests_per_day} /></Field>
                  <Field label="Conservación de datos (meses)" htmlFor="p6" error={errors.retention_months} hint="Después se anonimizan."><Input id="p6" name="retention_months" type="number" min={6} max={120} defaultValue={policy.retention_months} /></Field>
                </div>
                <Field label="Lugar de atención predeterminado" htmlFor="p7" error={errors.default_location}><Input id="p7" name="default_location" defaultValue={policy.default_location} /></Field>
                <Field label="Indicaciones para las familias" htmlFor="p8" hint="Se muestran al confirmar una cita."><Textarea id="p8" name="attention_guidelines" defaultValue={policy.attention_guidelines} maxLength={1000} /></Field>
                <Field label="Contacto del responsable de datos personales" htmlFor="p9" optional hint="Aparece en el aviso de privacidad."><Input id="p9" name="privacy_officer_contact" defaultValue={policy.privacy_officer_contact ?? ""} /></Field>
                <Button type="submit" loading={pending} className="self-start">Guardar políticas</Button>
              </>)}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="ciclos" className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader><CardTitle>Ciclos escolares</CardTitle><CardDescription>El historial de citas de ciclos anteriores se conserva y puede consultarse.</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            {cycles.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3.5">
                <div className="min-w-0 flex-1"><p className="font-semibold">Ciclo {c.name}</p><p className="text-sm text-muted">{formatDate(c.starts_on + "T18:00:00Z")} — {formatDate(c.ends_on + "T18:00:00Z")}</p></div>
                {c.is_current ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><CheckCircle2 className="size-4" /> Vigente</span> : (
                  <ActionButton size="sm" variant="outline" action={activateCycle.bind(null, c.id, true)}
                    confirm={`¿Activar el ciclo ${c.name}? Se copiarán grupos, asignaciones y jornadas del ciclo vigente; los docentes deberán revisar su horario.`}>Activar</ActionButton>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="h-fit">
          <CardHeader><CardTitle>Nuevo ciclo</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={saveCycle} resetOnSuccess>
              {({ pending, errors }) => (<>
                <Field label="Nombre" htmlFor="cy-n" error={errors.name}><Input id="cy-n" name="name" placeholder="2027-2028" required /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Inicio" htmlFor="cy-s"><Input id="cy-s" name="starts_on" type="date" required /></Field>
                  <Field label="Fin" htmlFor="cy-e" error={errors.ends_on}><Input id="cy-e" name="ends_on" type="date" required /></Field>
                </div>
                <Button type="submit" loading={pending}>Crear ciclo</Button>
              </>)}
            </ActionForm>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
