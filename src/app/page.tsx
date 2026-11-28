import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { getSession, getSchool, publicStorageUrl } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { InstallHint } from "@/components/app/install-hint";
import {
  Bolt, CalendarArt, ClockArt, Conecti, FamilyArt, KeyArt, SchoolArt, ShieldArt, Sparkle, Speech, Star,
} from "@/components/art/illustrations";

export default async function Landing() {
  if (await getSession()) redirect("/inicio");
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);
  const schoolName = school?.name ?? "Escuela Secundaria Francisco Severo Maldonado";

  return (
    <div className="min-h-dvh overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-12 rounded-2xl border-[2.5px] border-ink bg-white object-contain p-0.5" />
          ) : (
            <span className="grid size-12 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-ink bg-sun font-display text-lg font-bold text-ink shadow-[0_4px_0_var(--ink)]">SC</span>
          )}
          <span className="leading-tight">
            <span className="block font-display text-[21px] font-bold text-ink">Severo Conecta</span>
            <span className="block text-[13px] font-bold text-ink/65">{school?.short_name ?? "Severo Maldonado"}</span>
          </span>
        </Link>
        <div className="flex gap-2">
          <Button asChild variant="outline" className="hidden sm:inline-flex"><Link href="/registro">Crear cuenta</Link></Button>
          <Button asChild><Link href="/ingresar">Entrar</Link></Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-8">
        <section className="band relative mt-2 grid items-center gap-10 bg-sun px-5 py-9 sm:px-10 sm:py-12 lg:grid-cols-[1.15fr_1fr]">
          <Bolt className="absolute left-[47%] top-6 hidden w-8 rotate-12 animate-float lg:block" />
          <Sparkle className="absolute bottom-6 right-6 w-7 animate-twinkle" color="#1FB2EE" />
          <Star className="absolute right-8 top-6 w-8 animate-twinkle" color="#fff" />

          <div className="relative animate-fade-in">
            <p className="chip-tilt mb-5 bg-white text-ink">Para madres, padres y tutores</p>
            <h1 className="font-display text-[44px] font-bold leading-[0.95] text-ink sm:text-[64px] lg:text-[72px]">
              Platica con los <span className="tag-word">maestros</span> de tus hijos sin hacer fila.
            </h1>
            <p className="mt-5 max-w-lg text-[18px] font-semibold text-ink/85">
              Elige al docente, el día y la hora que dedica a las familias. Recibes la confirmación en tu celular.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="xl"><Link href="/registro">Crear mi cuenta <ArrowRight /></Link></Button>
              <Button asChild size="xl" variant="outline"><Link href="/ingresar">Ya tengo cuenta</Link></Button>
            </div>
            <p className="mt-5 flex items-center gap-2 text-[14px] font-bold text-ink/80"><Lock className="size-4" /> Gratis para las familias · La escuela verifica cada cuenta</p>
          </div>

          <div className="relative mx-auto mt-14 w-full max-w-md lg:mt-0" aria-hidden>
            <div className="sticker notebook relative overflow-hidden p-5">
              <SchoolArt className="mx-auto w-56" />
              <div className="sticker-sm mt-4 bg-white p-4">
                <div className="flex items-center gap-3">
                  <CalendarArt className="w-14 shrink-0" day="8" />
                  <div className="min-w-0">
                    <p className="font-display text-[18px] font-semibold text-ink">Martes 8 · 09:30 h</p>
                    <p className="text-[14px] font-bold text-ink/70">Profra. Laura · Matemáticas</p>
                  </div>
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-mint px-3 py-0.5 font-display text-[14px] font-semibold text-ink">✓ ¡Cita confirmada!</p>
              </div>
            </div>
            <div className="absolute -left-4 -top-14 flex items-start gap-1 sm:-left-14">
              <Conecti mood="wow" className="w-24 animate-float sm:w-28" />
              <Speech side="left" className="mt-3 hidden max-w-48 text-[15px] sm:block">¡Hola! Soy Conecti. Te ayudo a agendar.</Speech>
            </div>
          </div>
        </section>

        <section className="mt-20 grid gap-6 md:grid-cols-3">
          {[
            { art: <FamilyArt className="w-28" />, bg: "bg-sky-light", t: "Sólo los maestros de tus hijos", d: "Ves únicamente a quienes les dan clase este ciclo escolar.", r: "-1deg" },
            { art: <ClockArt className="w-20" />, bg: "bg-mint-light", t: "Nunca en horas de clase", d: "Cada docente elige los espacios que dedica a las familias.", r: "0.6deg" },
            { art: <ShieldArt className="w-20" />, bg: "bg-rose-light", t: "Tus datos, protegidos", d: "La escuela aprueba cada cuenta. Nadie ve información de otras familias.", r: "-0.5deg" },
          ].map(({ art, bg, t, d, r }) => (
            <article key={t} className="sticker overflow-hidden" style={{ rotate: r }}>
              <div className={`grid h-36 place-items-center border-b-[2.5px] border-ink ${bg}`}>{art}</div>
              <div className="p-5">
                <h2 className="font-display text-[22px] font-semibold leading-tight text-ink">{t}</h2>
                <p className="mt-1.5 text-[16px] font-semibold text-ink/75">{d}</p>
              </div>
            </article>
          ))}
        </section>

        <section className="mt-20">
          <h2 className="text-center font-display text-[36px] font-bold text-ink sm:text-[46px]">Así de <span className="tag-word bg-sky-light">fácil</span></h2>
          <ol className="mx-auto mt-12 grid max-w-5xl gap-8 md:grid-cols-3 md:gap-5">
            {[
              { n: 1, t: "Crea tu cuenta", d: "Sólo tu nombre, tu correo y una contraseña.", art: <Conecti className="w-16 shrink-0" />, c: "bg-sun" },
              { n: 2, t: "Escribe el código", d: "La escuela te da un código de 8 letras por cada hijo.", art: <KeyArt className="w-16 shrink-0" />, c: "bg-sky" },
              { n: 3, t: "Agenda tu cita", d: "Elige maestro, día y hora. Te avisamos cuando la confirme.", art: <CalendarArt className="w-16 shrink-0" day="✓" />, c: "bg-mint" },
            ].map((s) => (
              <li key={s.n} className="sticker relative p-5 pt-8">
                <span className={`absolute -top-5 left-5 grid size-11 place-items-center rounded-full border-[2.5px] border-ink font-display text-[20px] font-bold text-ink shadow-[0_3px_0_var(--ink)] ${s.c}`}>{s.n}</span>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-[22px] font-semibold text-ink">{s.t}</p>
                    <p className="mt-1 text-[16px] font-semibold text-ink/75">{s.d}</p>
                  </div>
                  {s.art}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="band mt-20 flex flex-col items-center gap-5 bg-sky px-6 py-8 text-center sm:flex-row sm:text-left">
          <Conecti mood="feliz" className="w-24 shrink-0 animate-float" />
          <div className="flex-1">
            <p className="font-display text-[26px] font-bold text-ink">Llévala en tu celular</p>
            <p className="text-[16px] font-semibold text-ink/85">Funciona como una app y no ocupa espacio: se instala desde el navegador.</p>
          </div>
          <InstallHint />
        </section>
      </main>

      <footer className="border-t-[2.5px] border-ink bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-[14px] font-bold text-ink/75 sm:flex-row sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} {schoolName}</p>
          <Link href="/privacidad" className="underline decoration-sun decoration-[3px] underline-offset-4 hover:text-ink">Aviso de privacidad</Link>
        </div>
      </footer>
    </div>
  );
}
