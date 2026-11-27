import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-[1.75rem] font-bold tracking-tight">Crea tu cuenta de familia</h1>
      <p className="mt-1.5 text-muted">Sólo toma un minuto. Después vincularás a tus hijos con el código que te entrega la escuela.</p>
      <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-xs font-medium text-muted">
        {["Crea tu cuenta", "Vincula a tus hijos", "Agenda citas"].map((s, i) => (
          <li key={s} className="rounded-xl bg-white px-2 py-2.5 ring-1 ring-border">
            <span className={`mx-auto mb-1 grid size-6 place-items-center rounded-full text-[11px] font-bold ${i === 0 ? "bg-brand text-white" : "bg-slate-100 text-slate-500"}`}>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <RegisterForm />
      <p className="mt-6 text-center text-[15px] text-muted">
        ¿Ya tienes cuenta? <Link href="/ingresar" className="font-semibold text-brand hover:underline">Ingresa</Link>
      </p>
      <p className="mt-3 text-center text-xs text-muted">¿Eres docente? Tu cuenta la crea la dirección de la escuela.</p>
    </>
  );
}
