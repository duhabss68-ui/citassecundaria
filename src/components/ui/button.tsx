import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white hover:bg-brand-700",
        accent: "bg-accent text-white hover:bg-accent-700",
        secondary: "bg-brand-50 text-brand-800 hover:bg-brand-100",
        outline: "border border-line bg-white text-ink hover:border-brand-300 hover:bg-brand-50",
        ghost: "text-ink hover:bg-brand-50",
        danger: "bg-rose text-white hover:brightness-95",
        "danger-soft": "bg-rose-soft text-rose hover:bg-rose-light",
        success: "bg-mint text-white hover:bg-mint-dark",
        link: "h-auto px-0 text-brand underline decoration-brand-300 underline-offset-4 hover:decoration-brand",
      },
      size: {
        sm: "h-10 px-3.5 text-[15px]",
        md: "h-12 px-5 text-[16px]",
        lg: "h-13 px-6 text-[17px]",
        xl: "h-14 px-7 text-[18px]",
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
