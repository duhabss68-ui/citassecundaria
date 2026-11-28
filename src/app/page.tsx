import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, getSchool, publicStorageUrl } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { InstallHint } from "@/components/app/install-hint";
import { Citatorio } from "@/components/app/citatorio";

export default async function Landing() {
  if (await getSession()) redirect("/inicio");
  const school = await getSchool().catch(() => null);
  const logo = publicStorageUrl("branding", school?.logo_path);
  const schoolName = school?.name ?? "Escuela Secundaria Francisco Severo Maldonado";

  return (
    <div className="min-h-dvh overflow-x-hidden bg-background">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <Link href="/" className="flex min-w-0 items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-11 rounded-lg object-contain" />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand text-[16px] font-bold text-white">SC</span>
            )}
            <span className="min-w-0 leading-tight">
              <span className="block text-[18px] font-bold text-ink">Severo Conecta</span>
              <span className="block truncate text-[13px] text-muted">{schoolName}</span>
            </span>
          </Link>
          <Button asChild variant="outline" size="sm"><Link href="/ingresar">Entrar</Link></Button>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-12 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:pt-20">
          <div>
            <h1 className="max-w-[16ch] text-[40px] font-bold leading-[1.05] text-ink sm:text-[56px]">
              Pide tu cita con los maestros de tus hijos.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[19px] leading-relaxed text-muted">
              Eliges al docente, el día y la hora que dedica a atender familias. La escuela te confirma por aquí, sin filas ni llamadas.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="xl"><Link href="/ingresar">Entrar con mi celular</Link></Button>
              <Button asChild size="xl" variant="outline"><Link href="/registro">Es mi primera vez</Link></Button>
            </div>
            <p className="mt-4 text-[15px] text-muted">Es gratuito. Sólo necesitas el talón con QR que te entrega la escuela.</p>
          </div>
          <Citatorio school={schoolName} />
        </section>

        <section className="border-y border-line bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-8 lg:grid-cols-[18rem_1fr]">
            <h2 className="text-[28px] font-bold text-ink">Cómo pedir una cita</h2>
            <ol className="grid gap-8 sm:grid-cols-3">
              {[
                ["Escanea el talón", "Con la cámara de tu celular, escanea el QR del papel que te dio la escuela."],
                ["Escribe tu celular y un NIP", "Tu nombre, tu número y 6 números que recuerdes. Sin correo ni contraseñas."],
                ["Elige día y hora", "Ves sólo los horarios que el maestro reservó para familias. Te avisamos cuando confirme."],
              ].map(([t, d], i) => (
                <li key={t} className="border-t-2 border-brand pt-4">
                  <p className="text-[15px] font-bold text-brand">Paso {i + 1}</p>
                  <p className="mt-1 text-[20px] font-bold text-ink">{t}</p>
                  <p className="mt-1.5 text-[16px] leading-relaxed text-muted">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-8 lg:grid-cols-[18rem_1fr]">
          <h2 className="text-[28px] font-bold text-ink">Lo que la escuela cuida</h2>
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {[
              ["Nunca en horas de clase", "El sistema sólo ofrece los espacios libres que cada docente autoriza para atender a familias."],
              ["Sólo los maestros de tus hijos", "Ves a quienes les dan clase este ciclo escolar, y a nadie más."],
              ["Datos protegidos", "No se pide la CURP. Ninguna familia puede ver información de otra."],
              ["Constancia de cada reunión", "Cada cita tiene folio, comprobante y los acuerdos que el maestro decida compartir."],
            ].map(([t, d]) => (
              <div key={t}>
                <dt className="text-[19px] font-bold text-ink">{t}</dt>
                <dd className="mt-1 max-w-[48ch] text-[16px] leading-relaxed text-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-brand text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <p className="text-[24px] font-bold">Tenla a la mano en tu celular</p>
              <p className="mt-1 max-w-[52ch] text-[16px] text-white/80">Se instala desde el navegador como una aplicación, sin descargar nada de una tienda.</p>
            </div>
            <InstallHint />
          </div>
        </section>
      </main>

      <footer className="bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-[14px] text-muted sm:flex-row sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} {schoolName}</p>
          <Link href="/privacidad" className="underline underline-offset-4 hover:text-ink">Aviso de privacidad</Link>
        </div>
      </footer>
    </div>
  );
}
