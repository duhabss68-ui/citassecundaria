"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/form";
import { respondAppointment } from "@/lib/appointment-actions";

export function QuickResponse({ id, guardianName }: { id: string; guardianName: string }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const respond = (accept: boolean) => start(async () => {
    const r = await respondAppointment(id, accept, msg);
    if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error);
  });
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
      <Button variant="success" onClick={() => respond(true)} loading={pending && !open}><Check /> Aceptar</Button>
      <Button variant="danger-soft" onClick={() => setOpen(true)} disabled={pending}><X /> Rechazar</Button>
      <Button variant="outline" asChild><Link href={`/docente/citas/${id}`}>Otro horario</Link></Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Rechazar solicitud" description={`Explica a ${guardianName} el motivo. Sé breve y cordial.`}>
          <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} maxLength={500} autoFocus placeholder="Ej. Ese día tengo junta de Consejo Técnico. ¿Podría agendar el jueves?" aria-label="Motivo" />
          <Button className="mt-4" variant="danger" size="lg" block loading={pending} onClick={() => respond(false)}>Enviar</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
