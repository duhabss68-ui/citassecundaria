import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="font-display text-[32px] font-bold leading-tight text-ink">Crea tu cuenta de familia</h1>
      <p className="mt-1.5 text-[16px] font-semibold text-ink/75">Sólo toma un minuto. Después vincularás a tus hijos con el código que te entrega la escuela.</p>
      <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-xs font-extrabold text-ink/75">
        {["Crea tu cuenta", "Vincula a tus hijos", "Agenda citas"].map((s, i) => (
          <li key={s} className="rounded-2xl border-2 border-ink bg-white px-2 py-2.5 shadow-[0_3px_0_var(--ink)]">
            <span className={`mx-auto mb-1 grid size-6 place-items-center rounded-full text-[11px] font-bold ${i === 0 ? "border-2 border-ink bg-sun text-ink" : "border-2 border-ink/30 bg-white text-ink/50"}`}>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <RegisterForm />
      <p className="mt-6 text-center text-[15px] text-muted">
        ¿Ya tienes cuenta? <Link href="/ingresar" className="font-semibold text-ink hover:underline">Ingresa</Link>
      </p>
      <p className="mt-3 text-center text-xs text-muted">¿Eres docente? Tu cuenta la crea la dirección de la escuela.</p>
    </>
  );
}
