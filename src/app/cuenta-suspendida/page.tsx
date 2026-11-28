import { ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Cuenta suspendida" };

export default function Suspended() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 grid size-16 place-items-center rounded-2xl bg-rose-soft text-[#c2255c]"><ShieldOff className="size-8" /></div>
      <h1 className="text-2xl font-bold">Tu cuenta está suspendida</h1>
      <p className="mt-2 text-muted">Comunícate con la dirección de la escuela para más información.</p>
      <form action="/auth/salir" method="post" className="mt-6"><Button variant="outline">Cerrar sesión</Button></form>
    </main>
  );
}
