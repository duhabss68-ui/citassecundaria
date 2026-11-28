"use client";
import * as React from "react";
import * as Sw from "@radix-ui/react-switch";
import * as T from "@radix-ui/react-tabs";
import * as Dd from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof Sw.Root>) {
  return (
    <Sw.Root
      className={cn("relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full bg-[#C5CED9] transition-colors data-[state=checked]:bg-brand disabled:opacity-50", className)}
      {...props}
    >
      <Sw.Thumb className="block size-5 translate-x-1 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-6" />
    </Sw.Root>
  );
}

export const Tabs = T.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof T.List>) {
  return <T.List className={cn("inline-flex max-w-full gap-1 overflow-x-auto border-b border-line scrollbar-none", className)} {...props} />;
}
export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof T.Trigger>) {
  return (
    <T.Trigger
      className={cn("-mb-px inline-flex h-11 items-center gap-1.5 whitespace-nowrap border-b-[3px] border-transparent px-3.5 text-[16px] font-semibold text-muted transition-colors hover:text-ink data-[state=active]:border-brand data-[state=active]:text-ink", className)}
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
      <Dd.Content sideOffset={8} align="end" className={cn("z-50 min-w-60 rounded-xl border border-line bg-surface p-1.5 shadow-[0_16px_40px_-16px_rgb(24_33_47/0.3)] animate-pop", className)} {...props} />
    </Dd.Portal>
  );
}
export function DropdownMenuItem({ className, ...props }: React.ComponentProps<typeof Dd.Item>) {
  return <Dd.Item className={cn("flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink outline-none data-[highlighted]:bg-brand-50 [&_svg]:size-4 [&_svg]:text-muted", className)} {...props} />;
}
export const DropdownMenuSeparator = () => <Dd.Separator className="my-1 h-px bg-line" />;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => (
  <Dd.Label className="px-3 py-2 text-xs font-medium text-muted">{children}</Dd.Label>
);
