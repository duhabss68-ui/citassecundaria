import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const code = String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return (
    <>
      <h1 className="text-[30px] font-bold leading-tight text-ink">Entra por primera vez</h1>
      <p className="mt-1.5 text-[17px] text-ink/75">
        Necesitas el papel con el código que te dio la escuela. Toma un minuto y no necesitas correo.
      </p>
      <RegisterForm initialCode={code} />
      <p className="mt-7 text-center text-[16px] text-muted">
        ¿Ya entraste antes? <Link href="/ingresar" className="font-semibold text-ink underline underline-offset-4">Entra con tu celular</Link>
      </p>
      <p className="mt-2 text-center text-[14px] text-muted">¿No tienes el papel? Pídelo en la dirección de la escuela.</p>
    </>
  );
}
