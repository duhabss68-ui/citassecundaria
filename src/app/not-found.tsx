import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand"><Compass className="size-8" /></div>
      <h1 className="text-2xl font-bold">No encontramos esta página</h1>
      <p className="mt-2 text-muted">Puede que el enlace sea incorrecto o que no tengas permiso para ver este contenido.</p>
      <Link href="/inicio" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand px-6 font-semibold text-white">Ir al inicio</Link>
    </main>
  );
}
