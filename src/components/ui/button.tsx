import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-display font-semibold tracking-wide transition-[transform,box-shadow,background-color] duration-150 select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "border-[2.5px] border-ink bg-brand text-white shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        accent: "border-[2.5px] border-ink bg-sun text-ink shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        secondary: "border-[2.5px] border-ink bg-sky-soft text-ink shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:bg-sky-light hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        outline: "border-[2.5px] border-ink bg-white text-ink shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        ghost: "text-ink hover:bg-sky-soft",
        danger: "border-[2.5px] border-ink bg-rose text-white shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        "danger-soft": "border-[2.5px] border-ink bg-rose-soft text-ink shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:bg-rose-light hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        success: "border-[2.5px] border-ink bg-mint text-ink shadow-[0_4px_0_var(--ink)] hover:-translate-y-0.5 hover:shadow-[0_6px_0_var(--ink)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--ink)]",
        link: "text-ink font-bold underline decoration-sun decoration-[3px] underline-offset-4 hover:decoration-sky px-0 h-auto",
      },
      size: {
        sm: "h-10 px-4 text-[15px]",
        md: "h-12 px-5 text-[16px]",
        lg: "h-13 px-7 text-[17px]",
        xl: "h-15 px-8 text-[18px]",
        icon: "size-11",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export function Button({ className, variant, size, block, asChild, loading, children, disabled, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size, block }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {asChild ? children : (<>{loading && <Loader2 className="animate-spin" aria-hidden />}{children}</>)}
    </Comp>
  );
}
