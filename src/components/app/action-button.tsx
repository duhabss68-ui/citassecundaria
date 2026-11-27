"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

/** Botón que ejecuta una Server Action, muestra estado de carga y notifica el resultado. */
export function ActionButton({ action, confirm, onDone, children, ...props }: Omit<ButtonProps, "onClick" | "action"> & {
  action: () => Promise<ActionResult<unknown>>;
  confirm?: string;
  onDone?: (r: ActionResult<unknown>) => void;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      {...props}
      loading={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await action();
          if (r.ok) { if (r.message) toast.success(r.message); router.refresh(); }
          else toast.error(r.error);
          onDone?.(r);
        });
      }}
    >
      {children}
    </Button>
  );
}
