"use client";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, icon: Icon, tone = "neutral", trend, delay = 0 }: {
  label: string; value: string; icon: LucideIcon;
  tone?: "positive" | "negative" | "primary" | "neutral";
  trend?: string; delay?: number;
}) {
  const accents: Record<string, { ring: string; iconBox: string }> = {
    positive: { ring: "border-success/25", iconBox: "bg-success/15 text-success" },
    negative: { ring: "border-destructive/25", iconBox: "bg-destructive/15 text-destructive" },
    primary:  { ring: "border-primary/30", iconBox: "gradient-primary text-primary-foreground shadow-glow" },
    neutral:  { ring: "border-border/70", iconBox: "bg-accent text-accent-foreground" },
  };
  const a = accents[tone];

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay, ease: "easeOut" }}>
      <Card className={cn("flex items-center gap-4 p-5", a.ring)}>
        <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", a.iconBox)}>
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className={cn("mt-0.5 truncate text-xl font-extrabold tabular", tone === "positive" && "text-positive", tone === "negative" && "text-negative")}>{value}</p>
          {trend && <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{trend}</p>}
        </div>
      </Card>
    </motion.div>
  );
}

// Cartes en cascade (stagger) pour les grilles de stats
export function Stagger({ children, count }: { children: React.ReactNode; count: number }) {
  return <>{children}</>;
}
