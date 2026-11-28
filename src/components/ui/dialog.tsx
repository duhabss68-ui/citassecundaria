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
      <D.Overlay className="fixed inset-0 z-50 bg-[#18212F]/40 data-[state=open]:animate-fade-in" />
      <D.Content
        className={cn(
"fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-line bg-surface p-6 pb-safe data-[state=open]:animate-fade-in",
"sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-6 sm:shadow-[0_24px_60px_-20px_rgb(24_33_47/0.35)] sm:data-[state=open]:animate-pop",
          className,
        )}
        {...props}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="mb-5 pr-8">
          <D.Title className="text-[21px] font-bold text-ink">{title}</D.Title>
          {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
        </div>
        {children}
        <D.Close className="absolute right-4 top-4 grid size-10 place-items-center rounded-lg text-muted hover:bg-brand-50 hover:text-ink" aria-label="Cerrar">
          <X className="size-5" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
