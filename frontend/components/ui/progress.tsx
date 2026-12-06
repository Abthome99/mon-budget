"use client";
import * as React from "react";
import * as Prisma from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

const Progress = ({ value = 0, className, indicatorClassName }: { value?: number; className?: string; indicatorClassName?: string }) => (
  <Prisma.Root className={cn("relative h-2.5 w-full overflow-hidden rounded-full bg-muted", className)} value={Math.min(100, Math.max(0, value))}>
    <Prisma.Indicator
      className={cn("h-full w-full flex-1 bg-primary transition-transform duration-700 ease-out", indicatorClassName)}
      style={{ transform: `translateX(-${100 - Math.min(100, Math.max(0, value))}%)` }}
    />
  </Prisma.Root>
);

export { Progress };
