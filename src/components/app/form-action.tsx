"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";


/**
 * Formulario conectado a una Server Action con validación del servidor,
 * mensajes por campo, avisos (toast) y estado de envío accesible.
 */
export function ActionForm<T = undefined>({ action, children, className, onSuccess, resetOnSuccess, redirectTo }: {
  action: (prev: ActionResult<T> | null, fd: FormData) => Promise<ActionResult<T>>;
  children: (state: { pending: boolean; errors: Record<string, string> }) => React.ReactNode;
  className?: string;
  onSuccess?: (r: ActionResult<T>) => void;
  resetOnSuccess?: boolean;
  redirectTo?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionResult<T> | null, FormData>(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } else if (!state.fieldErrors) {
      toast.error(state.error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form ref={ref} action={formAction} className={cn("flex flex-col gap-4", className)} noValidate
      // React borra los campos al terminar una acción de formulario; enviarla a
      // mano conserva lo escrito si hay un error (p. ej. NIP incorrecto).
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}>
      {state && !state.ok && state.fieldErrors && (
        <div role="alert" className="rounded-xl bg-rose-soft px-4 py-3 text-sm text-[#c2255c] border border-line">{state.error}</div>
      )}
      {children({ pending, errors })}
    </form>
  );
}
