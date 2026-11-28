import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; correo?: string }> }) {
  const { next, error, correo } = await searchParams;
  const staff = correo === "1";
  return (
    <>
      <h1 className="text-[30px] font-bold leading-tight text-ink">{staff ? "Personal de la escuela" : "Bienvenido"}</h1>
      <p className="mt-1.5 text-[17px] text-ink/75">
        {staff ? "Docentes y dirección: entra con tu correo y contraseña." : "Entra con tu número de celular y tu NIP."}
      </p>
      {error && (
        <p role="alert" className="mt-5 rounded-xl border border-line bg-sun-soft px-4 py-3 text-sm text-ink">
          {error === "link" ? "El enlace no es válido o ya expiró. Solicita uno nuevo." : "Ocurrió un problema. Inténtalo de nuevo."}
        </p>
      )}
      <LoginForm next={next ?? "/inicio"} demo={env.demoMode} staff={staff} />
    </>
  );
}
