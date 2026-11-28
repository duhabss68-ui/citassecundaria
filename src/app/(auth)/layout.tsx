import Link from "next/link";
import { getSchool, publicStorageUrl } from "@/lib/auth";
import { Citatorio } from "@/components/app/citatorio";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);
  const schoolName = school?.name ?? "Escuela Secundaria Francisco Severo Maldonado";
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <aside className="hidden flex-col justify-between bg-brand p-12 text-white lg:flex">
        <Link href="/" className="flex items-center gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-12 rounded-lg bg-white object-contain p-1" />
          ) : (
            <span className="grid size-12 place-items-center rounded-lg bg-white text-[17px] font-bold text-brand">SC</span>
          )}
          <span className="leading-tight">
            <span className="block text-[20px] font-bold">Severo Conecta</span>
            <span className="block text-[14px] text-white/75">{schoolName}</span>
          </span>
        </Link>
        <div className="max-w-md">
          <p className="text-[34px] font-bold leading-tight">Las citas con la escuela, en orden y con constancia.</p>
          <div className="mt-10 scale-[0.88] origin-top-left">
            <Citatorio school={schoolName} animate={false} />
          </div>
        </div>
        <Link href="/privacidad" className="text-[14px] text-white/70 underline underline-offset-4 hover:text-white">Aviso de privacidad</Link>
      </aside>

      <main className="flex flex-col bg-white px-4 py-6 sm:px-10">
        <Link href="/" className="mb-8 flex items-center gap-3 lg:hidden">
          <span className="grid size-11 place-items-center rounded-lg bg-brand text-[16px] font-bold text-white">SC</span>
          <span className="leading-tight">
            <span className="block text-[18px] font-bold text-ink">Severo Conecta</span>
            <span className="block text-[13px] text-muted">{school?.short_name ?? "Severo Maldonado"}</span>
          </span>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">{children}</div>
        <p className="mt-8 text-center text-[14px] text-muted lg:hidden">
          <Link href="/privacidad" className="underline underline-offset-4">Aviso de privacidad</Link>
        </p>
      </main>
    </div>
  );
}
