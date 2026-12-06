"use client";
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "gradient-primary text-primary-foreground shadow-lift hover:opacity-90 hover:shadow-glow",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/70 border border-border/60",
        ghost: "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
        outline: "border border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent/50",
        destructive: "bg-destructive text-destructive-foreground shadow-lift hover:opacity-90",
        success: "bg-success text-success-foreground shadow-lift hover:opacity-90",
        link: "text-primary underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        default: "h-10 px-5 py-2.5", sm: "h-8 rounded-lg px-3 text-xs", lg: "h-12 px-7 text-base", icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={loading || disabled}
      {...props}
    >
      {loading ? (<><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{children}</>) : children}
    </button>
  )
);
Button.displayName = "Button";

export { Button, buttonVariants };
