"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({ className, children, title, description, ...props }:
  React.ComponentProps<typeof D.Content> & { title: string; description?: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-[#1b2a4a]/45 data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[30px] border-[3px] border-b-0 border-ink bg-surface p-6 pb-safe data-[state=open]:animate-fade-in",
          "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[30px] sm:border-b-[3px] sm:pb-6 sm:shadow-[0_8px_0_var(--ink)] sm:data-[state=open]:animate-pop",
          className,
        )}
        {...props}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-ink/25 sm:hidden" aria-hidden />
        <div className="mb-5 pr-8">
          <D.Title className="font-display text-[22px] font-semibold text-ink">{title}</D.Title>
          {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        </div>
        {children}
        <D.Close className="absolute right-4 top-4 grid size-10 place-items-center rounded-full border-2 border-ink bg-white text-ink shadow-[0_3px_0_var(--ink)] hover:bg-rose-soft" aria-label="Cerrar">
          <X className="size-5" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
