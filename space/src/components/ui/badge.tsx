import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-secondary-foreground",
        outline: "border-border bg-transparent text-muted-foreground",
        primary:
          "border-primary/25 bg-primary/10 text-primary dark:text-foreground",
        success:
          "border-foreground/30 bg-foreground/[0.08] text-foreground",
        warning:
          "border-foreground/25 bg-foreground/[0.06] text-foreground",
        danger:
          "border-foreground/25 bg-foreground/[0.06] text-foreground",
        cosmic:
          "border-transparent bg-cosmic text-white shadow-[0_4px_14px_-4px_rgba(161,161,170,0.6)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
