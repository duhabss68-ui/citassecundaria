"use client";
import { useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resetFamilyPin } from "../actions";

/** Genera un NIP nuevo y lo muestra para dictarlo a la familia. */
export function PinReset({ userId, name }: { userId: string; name: string }) {
  const [pending, start] = useTransition();
  const [pin, setPin] = useState<string | null>(null);
  if (pin) {
    return (
      <div className="rounded-lg border border-line bg-sun-soft px-3 py-2 text-right" role="status">
        <p className="text-xs text-muted">NIP nuevo de {name.split(" ")[0]}</p>
        <p className="font-mono text-2xl font-bold tracking-[0.25em] text-ink">{pin}</p>
        <p className="text-xs text-muted">Díctaselo; no se vuelve a mostrar.</p>
      </div>
    );
  }
  return (
    <Button size="sm" variant="outline" loading={pending}
      onClick={() => {
        if (!window.confirm(`¿Dar un NIP nuevo a ${name}? El anterior dejará de funcionar.`)) return;
        start(async () => {
          const r = await resetFamilyPin(userId);
          if (r.ok && r.data) setPin(r.data.pin); else if (!r.ok) toast.error(r.error);
        });
      }}>
      <KeyRound /> Nuevo NIP
    </Button>
  );
}
