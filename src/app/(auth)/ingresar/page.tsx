import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <>
      <h1 className="text-[1.75rem] font-bold tracking-tight">Bienvenido de nuevo</h1>
      <p className="mt-1.5 text-muted">Ingresa con el correo que registraste en la escuela.</p>
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
          {error === "link" ? "El enlace no es válido o ya expiró. Solicita uno nuevo." : "Ocurrió un problema. Inténtalo de nuevo."}
        </p>
      )}
      <LoginForm next={next ?? "/inicio"} demo={env.demoMode} />
    </>
  );
}
