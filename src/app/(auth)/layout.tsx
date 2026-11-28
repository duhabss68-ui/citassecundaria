import Link from "next/link";
import { getSchool, publicStorageUrl } from "@/lib/auth";
import { CalendarArt, Conecti, SchoolArt, Sparkle, Speech, Star, Bolt } from "@/components/art/illustrations";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden p-6 lg:block">
        <div className="band flex h-full flex-col justify-between bg-sun p-10">
          <Star className="absolute right-10 top-10 w-9 animate-twinkle" color="#fff" />
          <Sparkle className="absolute bottom-44 right-12 w-8 animate-twinkle" color="#1FB2EE" />
          <Bolt className="absolute right-[18%] top-[30%] w-8 rotate-12 animate-float" />
          <Link href="/" className="relative flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-14 rounded-2xl border-[2.5px] border-ink bg-white object-contain p-1" />
            ) : (
              <span className="grid size-14 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-ink bg-white font-display text-xl font-bold text-ink shadow-[0_4px_0_var(--ink)]">SC</span>
            )}
            <span>
              <span className="block font-display text-[24px] font-bold text-ink">Severo Conecta</span>
              <span className="block text-[14px] font-bold text-ink/75">{school?.name ?? "Escuela Secundaria Francisco Severo Maldonado"}</span>
            </span>
          </Link>
          <div className="relative">
            <h2 className="max-w-md font-display text-[52px] font-bold leading-[0.95] text-ink">
              La escuela y tu familia, <span className="tag-word">más cerca.</span>
            </h2>
            <div className="sticker notebook mt-8 flex max-w-md items-end justify-between gap-4 p-5">
              <SchoolArt className="w-44" />
              <CalendarArt className="w-20" day="8" />
            </div>
          </div>
          <div className="relative flex items-end gap-3">
            <Conecti mood="feliz" className="w-24 animate-float" />
            <Speech className="mb-10 max-w-xs">Agenda en minutos y recibe la confirmación en tu celular.</Speech>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="mb-6 flex items-center gap-3 lg:hidden">
          <span className="grid size-12 -rotate-6 place-items-center rounded-2xl border-[2.5px] border-ink bg-sun font-display text-lg font-bold text-ink shadow-[0_4px_0_var(--ink)]">SC</span>
          <span className="leading-tight">
            <span className="block font-display text-[20px] font-bold text-ink">Severo Conecta</span>
            <span className="block text-[13px] font-bold text-ink/65">{school?.short_name ?? "Severo Maldonado"}</span>
          </span>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
          <div className="sticker p-6 animate-fade-in sm:p-8">{children}</div>
          <p className="mt-6 text-center text-[13px] font-bold text-ink/65">
            <Link href="/privacidad" className="underline decoration-sun decoration-[3px] underline-offset-4">Aviso de privacidad</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
