"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/form";
import { reviewLink } from "../actions";

export function ReviewButtons({ linkId }: { linkId: string }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const router = useRouter();
  const act = (approve: boolean) => start(async () => {
    const r = await reviewLink(linkId, approve, note);
    if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.error);
  });
  return (
    <div className="flex gap-2">
      <Button variant="success" onClick={() => act(true)} loading={pending && !open}><Check /> Aprobar</Button>
      <Button variant="danger-soft" onClick={() => setOpen(true)} disabled={pending}><X /> Rechazar</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Rechazar vinculación" description="La familia recibirá el motivo y la indicación de acudir a la dirección.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Ej. La persona no está registrada como tutor en el expediente." aria-label="Motivo" />
          <Button className="mt-4" variant="danger" block size="lg" loading={pending} onClick={() => act(false)}>Rechazar solicitud</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
