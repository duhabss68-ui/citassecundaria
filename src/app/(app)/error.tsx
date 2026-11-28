"use client";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-rose-soft text-[#c2255c]"><AlertTriangle className="size-7" /></div>
      <h1 className="text-xl font-bold">Algo salió mal</h1>
      <p className="mt-2 text-muted">No pudimos cargar esta sección. Verifica tu conexión e inténtalo de nuevo.</p>
      <Button className="mt-6" onClick={reset}>Reintentar</Button>
    </div>
  );
}
