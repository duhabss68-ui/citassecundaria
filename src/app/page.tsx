import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck2, ShieldCheck, Smartphone, BellRing, GraduationCap, Users, ArrowRight, Clock3, Lock } from "lucide-react";
import { getSession, getSchool, publicStorageUrl } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { InstallHint } from "@/components/app/install-hint";

export default async function Landing() {
  if (await getSession()) redirect("/inicio");
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);

  return (
    <div className="min-h-dvh bg-surface">
      <header className="mx-auto flex h-18 max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" className="size-10 rounded-xl object-contain" /> : <span className="grid size-10 place-items-center rounded-xl bg-brand text-sm font-bold text-white">SC</span>}
          <span className="leading-tight"><span className="block font-bold">Severo Conecta</span><span className="block text-xs text-muted">{school?.short_name ?? "Severo Maldonado"}</span></span>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="ghost" className="hidden sm:inline-flex"><Link href="/registro">Crear cuenta</Link></Button>
          <Button asChild><Link href="/ingresar">Ingresar</Link></Button>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_80%_-10%,color-mix(in_oklab,var(--brand)_14%,transparent),transparent),radial-gradient(40rem_24rem_at_0%_110%,color-mix(in_oklab,var(--accent)_10%,transparent),transparent)]" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-16">
            <div className="animate-fade-in">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700 ring-1 ring-brand-100">
                <GraduationCap className="size-4" /> {school?.name ?? "Escuela Secundaria Francisco Severo Maldonado"}
              </p>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-balance sm:text-5xl lg:text-[3.4rem]">
                Hablar con los maestros de tus hijos, <span className="text-brand">sin filas ni llamadas.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted">Agenda una reunión presencial en pocos pasos, en el horario que cada docente dedica a las familias. Recibe la confirmación y los acuerdos en tu celular.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="xl"><Link href="/registro">Crear mi cuenta <ArrowRight /></Link></Button>
                <Button asChild size="xl" variant="outline"><Link href="/ingresar">Ya tengo cuenta</Link></Button>
              </div>
              <p className="mt-4 flex items-center gap-2 text-sm text-muted"><Lock className="size-4" /> Gratuito para las familias · Datos protegidos y verificados por la escuela</p>
            </div>

            <div className="relative mx-auto w-full max-w-md animate-pop" aria-hidden>
              <div className="rounded-[2rem] border border-border bg-white p-5 shadow-lift">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Paso 4 de 5</p>
                <p className="mt-1 text-lg font-bold">Martes 8 de diciembre</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {["09:00", "09:15", "09:30", "09:45", "12:00", "12:15"].map((t, i) => (
                    <span key={t} className={`grid h-11 place-items-center rounded-xl border text-sm font-semibold ${i === 2 ? "border-brand bg-brand text-white" : "border-border"}`}>{t}</span>
                  ))}
                </div>
                <div className="mt-4 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-100">
                  <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800"><CalendarCheck2 className="size-4" /> Cita confirmada</p>
                  <p className="mt-1 text-sm text-emerald-900">Profra. Laura Méndez · Matemáticas</p>
                  <p className="text-xs text-emerald-700">Folio SC-26-K7M2QX · Aula 12</p>
                </div>
              </div>
              <div className="absolute -left-6 -bottom-12 hidden rounded-2xl border border-border bg-white p-3 shadow-lift sm:flex sm:items-center sm:gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-50 text-accent"><BellRing className="size-5" /></span>
                <span className="text-sm"><span className="block font-semibold">Recordatorio</span><span className="text-muted">Tu reunión es mañana</span></span>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-border bg-background">
          <div className="mx-auto grid max-w-6xl gap-6 px-5 py-14 sm:px-8 md:grid-cols-3">
            {[
              { icon: Users, t: "Sólo los docentes de tus hijos", d: "Ves únicamente a quienes atienden a tus hijos en el ciclo vigente." },
              { icon: Clock3, t: "Horarios autorizados", d: "Cada docente decide qué espacios libres dedica a las familias. Nunca durante clases." },
              { icon: ShieldCheck, t: "Información protegida", d: "La escuela valida tu relación con el estudiante. Nadie ve datos de otras familias." },
            ].map(({ icon: I, t, d }) => (
              <div key={t} className="rounded-2xl bg-surface p-6 shadow-soft ring-1 ring-border/70">
                <span className="mb-4 grid size-11 place-items-center rounded-xl bg-brand-50 text-brand"><I className="size-5" /></span>
                <h2 className="font-semibold">{t}</h2>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <h2 className="text-center text-2xl font-bold tracking-tight">¿Cómo funciona?</h2>
          <ol className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-3">
            {[["Crea tu cuenta", "Con tu correo y una contraseña."], ["Vincula a tu hijo", "Con su CURP y el código que te entrega la escuela."], ["Agenda", "Elige docente, fecha y hora. Recibirás la confirmación."]].map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-border p-5">
                <span className="grid size-9 place-items-center rounded-full bg-accent text-sm font-bold text-white">{i + 1}</span>
                <p className="mt-3 font-semibold">{t}</p><p className="text-sm text-muted">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mx-auto mt-10 flex max-w-2xl items-center gap-4 rounded-2xl bg-brand-50 p-5 ring-1 ring-brand-100">
            <Smartphone className="size-8 shrink-0 text-brand" />
            <div className="flex-1 text-sm"><p className="font-semibold">Instálala en tu celular</p><p className="text-muted">Funciona como una app, sin descargarla de una tienda.</p></div>
            <InstallHint />
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} {school?.name ?? "Escuela Secundaria Francisco Severo Maldonado"}</p>
          <Link href="/privacidad" className="hover:text-foreground">Aviso de privacidad</Link>
        </div>
      </footer>
    </div>
  );
}
