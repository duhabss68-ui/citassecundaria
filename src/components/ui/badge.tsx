import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-2.5 py-0.5 font-display text-xs font-semibold text-ink", className)}
      {...props}
    />
  );
}
