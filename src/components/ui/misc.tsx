"use client";
import * as React from "react";
import * as Sw from "@radix-ui/react-switch";
import * as T from "@radix-ui/react-tabs";
import * as Dd from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof Sw.Root>) {
  return (
    <Sw.Root
      className={cn("relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 border-ink bg-mist transition-colors data-[state=checked]:bg-mint disabled:opacity-50", className)}
      {...props}
    >
      <Sw.Thumb className="block size-5 translate-x-1 rounded-full border-2 border-ink bg-white transition-transform data-[state=checked]:translate-x-7" />
    </Sw.Root>
  );
}

export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("inline-flex max-w-full gap-1.5 overflow-x-auto rounded-full border-[2.5px] border-ink bg-white p-1.5 shadow-[0_4px_0_var(--ink)] scrollbar-none", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn("inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-4 font-display text-[15px] font-semibold text-ink/70 transition-all hover:bg-sky-soft data-[state=active]:bg-ink data-[state=active]:text-white [&[data-state=active]_svg]:text-sun", className)}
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
      <Dd.Content sideOffset={8} align="end" className={cn("z-50 min-w-60 rounded-[20px] border-[2.5px] border-ink bg-surface p-1.5 shadow-[0_6px_0_var(--ink)] animate-pop", className)} {...props} />
    </Dd.Portal>
  );
}
export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof Dd.Item>) {
  return <Dd.Item className={cn("flex cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-bold text-ink outline-none data-[highlighted]:bg-sky-soft [&_svg]:size-4", className)} {...props} />;
}
export const DropdownMenuSeparator = () => <Dd.Separator className="my-1 h-0.5 rounded bg-mist" />;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => (
  <Dd.Label className="px-3 py-2 text-xs font-medium text-muted">{children}</Dd.Label>
);
