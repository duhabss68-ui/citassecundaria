"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

/** Botón de instalación de la PWA (Android/escritorio) o instrucciones para iPhone. */
export function InstallHint() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const ios = useSyncExternalStore(noop, () => /iphone|ipad|ipod/i.test(navigator.userAgent), () => false);
  const installed = useSyncExternalStore(noop, () => window.matchMedia("(display-mode: standalone)").matches, () => false);
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setEvt(e as BeforeInstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  if (installed) return null;
  if (evt) return <Button size="sm" onClick={async () => { await evt.prompt(); setEvt(null); }}><Download /> Instalar</Button>;
  if (ios) return <p className="max-w-48 rounded-2xl border-2 border-ink bg-white px-3 py-2 text-[13px] font-bold text-ink">En Safari toca «Compartir» y luego «Agregar a inicio».</p>;
  return null;
}
