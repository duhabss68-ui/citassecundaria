import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="font-display text-[32px] font-bold leading-tight text-ink">Bienvenido de nuevo</h1>
      <p className="mt-1.5 text-[16px] font-semibold text-ink/75">Ingresa con el correo que registraste en la escuela.</p>
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-sun-soft px-4 py-3 text-sm text-ink border-2 border-ink">
          {error === "link" ? "El enlace no es válido o ya expiró. Solicita uno nuevo." : "Ocurrió un problema. Inténtalo de nuevo."}
        </p>
      )}
      <LoginForm next={next ?? "/inicio"} demo={env.demoMode} />
    </>
  );
}
