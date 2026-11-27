import { WifiOff } from "lucide-react";

export const metadata = { title: "Sin conexión" };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-slate-100 text-slate-500"><WifiOff className="size-8" /></div>
      <h1 className="text-2xl font-bold">Sin conexión a internet</h1>
      <p className="mt-2 text-muted">Revisa tu conexión. Tus citas están guardadas de forma segura y podrás consultarlas en cuanto vuelvas a estar en línea.</p>
      <a href="/inicio" className="mt-6 inline-flex h-12 items-center rounded-xl bg-brand px-6 font-semibold text-white">Reintentar</a>
    </main>
  );
}
