"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/form";
import { adminCancelAppointment } from "../actions";

export function AdminCancel({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm" className="text-[#c2255c]">Cancelar</Button></DialogTrigger>
      <DialogContent title="Cancelar cita" description="El docente y la familia recibirán el motivo.">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} aria-label="Motivo" />
        <Button className="mt-4" variant="danger" block loading={pending} disabled={reason.trim().length < 3}
          onClick={() => start(async () => { const r = await adminCancelAppointment(id, reason); if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error); })}>
          Cancelar cita
        </Button>
      </DialogContent>
    </Dialog>
  );
}
