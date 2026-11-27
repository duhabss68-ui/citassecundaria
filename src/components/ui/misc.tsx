"use client";
import * as React from "react";
import * as Sw from "@radix-ui/react-switch";
import * as T from "@radix-ui/react-tabs";
import * as Dd from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof Sw.Root>) {
  return (
    <Sw.Root
      className={cn("relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-brand disabled:opacity-50", className)}
      {...props}
    >
      <Sw.Thumb className="block size-5 translate-x-1 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-6" />
    </Sw.Root>
  );
}

export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 scrollbar-none", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn("inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium text-muted transition-all data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-sm", className)}
      {...props}
    />
  );
}
export const TabsContent = T.Content;

export const DropdownMenu = Dd.Root;
export const DropdownMenuTrigger = Dd.Trigger;
export function DropdownMenuContent({ className, ...props }: React.ComponentProps<typeof Dd.Content>) {
  return (
    <Dd.Portal>
      <Dd.Content sideOffset={8} align="end" className={cn("z-50 min-w-56 rounded-2xl border border-border bg-surface p-1.5 shadow-lift animate-pop", className)} {...props} />
    </Dd.Portal>
  );
}
export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof Dd.Item>) {
  return <Dd.Item className={cn("flex cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-slate-100 [&_svg]:size-4 [&_svg]:text-muted", className)} {...props} />;
}
export const DropdownMenuSeparator = () => <Dd.Separator className="my-1 h-px bg-border" />;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => (
  <Dd.Label className="px-3 py-2 text-xs font-medium text-muted">{children}</Dd.Label>
);
