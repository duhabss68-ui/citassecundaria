import Link from "next/link";
import { CalendarCheck2, ShieldCheck, Smartphone } from "lucide-react";
import { getSchool, publicStorageUrl } from "@/lib/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div aria-hidden className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 0, transparent 40%), radial-gradient(circle at 80% 70%, white 0, transparent 35%)" }} />
        <div aria-hidden className="absolute -bottom-32 -right-32 size-[28rem] rounded-full border-[48px] border-white/5" />
        <Link href="/" className="relative flex items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-12 rounded-2xl bg-white object-contain p-1" />
          ) : (
            <span className="grid size-12 place-items-center rounded-2xl bg-white/15 text-lg font-bold ring-1 ring-white/25">SC</span>
          )}
          <span>
            <span className="block text-lg font-bold">Severo Conecta</span>
            <span className="block text-sm text-white/75">{school?.name ?? "Escuela Secundaria Francisco Severo Maldonado"}</span>
          </span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-balance">La escuela y las familias, más cerca que nunca.</h2>
          <p className="mt-4 text-lg text-white/80">Agenda reuniones con los docentes de tus hijos en minutos, sin filas ni llamadas.</p>
          <ul className="mt-10 space-y-4 text-[15px]">
            {[
              { icon: CalendarCheck2, t: "Sólo horarios que el docente autorizó" },
              { icon: ShieldCheck, t: "Información protegida y verificada por la escuela" },
              { icon: Smartphone, t: "Instálala en tu celular como una app" },
            ].map(({ icon: I, t }) => (
              <li key={t} className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-white/10"><I className="size-5" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/60">© {new Date().getFullYear()} {school?.short_name ?? "Severo Maldonado"} · <Link href="/privacidad" className="underline underline-offset-4">Aviso de privacidad</Link></p>
      </aside>
      <main className="flex flex-col px-5 py-8 sm:px-10">
        <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-sm font-bold text-white">SC</span>
          <span className="leading-tight"><span className="block font-bold">Severo Conecta</span><span className="block text-xs text-muted">{school?.short_name}</span></span>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center animate-fade-in">{children}</div>
      </main>
    </div>
  );
}
