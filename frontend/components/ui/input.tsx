import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-xl border border-input bg-card px-4 py-2 text-sm shadow-sm transition-colors",
        "placeholder:text-muted-foreground/60 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/30",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

const Label = ({ className, children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
  <label className={cn("mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground", className)} {...props}>{children}</label>
);

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn("flex h-10 w-full cursor-pointer appearance-none rounded-xl border border-input bg-card px-4 py-2 text-sm shadow-sm transition-colors focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/30", className)}
      {...props}
    >{children}</select>
  )
);
Select.displayName = "Select";

export { Input, Label, Select };
