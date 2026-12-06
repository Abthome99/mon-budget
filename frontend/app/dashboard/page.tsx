"use client";
// Tableau de bord (4.2) — MÊMES appels API qu'avant : statsOverview, statsEvolution,
// budgetsOverview, transactions(limit 8). Aucun changement de calcul métier.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import { Wallet, TrendingUp, TrendingDown, PiggyBank, ArrowRight, ReceiptText } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro, formatDateFR, transactionLabel } from "@/lib/format";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/StatCard";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

const monthNames = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

export default function DashboardPage() {
  const [overview, setOverview] = useState<any>(null);
  const [evolution, setEvolution] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [txs, setTxs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const now = new Date();
        const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
        const [ov, evo, bud, tx] = await Promise.all([
          api.statsOverview({ startDate: start }),
          api.statsEvolution(),
          api.budgetsOverview(),
          api.transactions({ limit: 8 }),
        ]);
        setOverview(ov); setEvolution(evo); setBudgets(bud); setTxs(tx.items ?? []);
      } finally { setLoading(false); }
    }
    load();
  }, []);

  const chartData = useMemo(() => evolution.map((e) => ({
    ...e, month: monthNames[new Date(`${e.month}-01`).getMonth()] ?? e.month,
  })), [evolution]);

  if (loading) {
    return (
      <AppShell>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="h-32 animate-pulse bg-muted/60" />
          ))}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {/* En-tête de bienvenue */}
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 className="text-2xl font-extrabold tracking-tight">Vue d&apos;ensemble</h1>
        <p className="mt-1 text-sm text-muted-foreground">Votre situation financière en un coup d&apos;œil — actualisée après chaque opération.</p>
      </motion.div>

      {/* KPI financiers */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Solde total" value={formatEuro(overview?.totalBalance ?? 0)} icon={Wallet} tone="primary" delay={0} />
        <StatCard label="Revenus du mois" value={formatEuro(overview?.income ?? 0)} icon={TrendingUp} tone="positive" delay={0.08} />
        <StatCard label="Dépenses du mois" value={formatEuro(overview?.expenses ?? 0)} icon={TrendingDown} tone="negative" delay={0.16} />
        <StatCard label="Reste à vivre" value={formatEuro(overview?.resteAVivre ?? 0)} icon={PiggyBank}
                  tone={(overview?.resteAVivre ?? 0) >= 0 ? "positive" : "negative"} delay={0.24} />
      </div>

      {/* Graphiques */}
      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Évolution revenus / dépenses (12 mois)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData} margin={{ left: 8, right: 8 }}>
                <defs>
                  <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--success))" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="hsl(var(--success))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} width={64} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} €`} />
                <Tooltip formatter={(v: any) => formatEuro(v)} contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                <Area type="monotone" dataKey="income" name="Revenus" stroke="hsl(var(--success))" strokeWidth={2.5} fill="url(#gInc)" animationDuration={900} dot={false} activeDot={{ r: 5 }} />
                <Area type="monotone" dataKey="expenses" name="Dépenses" stroke="hsl(var(--destructive))" strokeWidth={2.5} fill="url(#gExp)" animationDuration={1100} dot={false} activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Budgets en cours</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {budgets.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-muted-foreground">Aucun budget actif.</p>
                <Link href="/budgets"><Button variant="outline" size="sm" className="mt-3">Créer mon premier budget</Button></Link>
              </div>
            ) : budgets.slice(0, 5).map((b: any, i: number) => {
              const pct = Math.min(100, b.consumptionPct ?? 0);
              const status = (b.consumptionPct ?? 0) >= 100 ? "Dépassement" : (b.consumptionPct ?? 0) >= 80 ? "Alerte" : "OK";
              const variant = status === "Dépassement" ? "destructive" : status === "Alerte" ? "warning" : "success";
              return (
                <motion.div key={b.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i, duration: 0.35 }}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{b.category?.name ?? b.name}</span>
                    <Badge variant={variant} className="shrink-0">{status} · {pct.toFixed(0)}%</Badge>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: 0.15 + 0.1 * i }}
                      className={`h-2 rounded-full ${pct >= 100 ? "bg-destructive" : pct >= 80 ? "bg-warning" : "bg-primary"}`} />
                  </div>
                </motion.div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Dernières transactions */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ReceiptText className="h-4 w-4 text-primary" aria-hidden /> Dernières opérations</CardTitle>
          <Link href="/transactions" aria-label="Voir toutes les transactions">
            <Button variant="ghost" size="sm" className="gap-1 text-primary">Tout voir <ArrowRight className="h-3.5 w-3.5" /></Button>
          </Link>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {txs.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Aucune transaction enregistrée pour le moment.</p> : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Libellé</TableHead><TableHead>Type</TableHead>
                  <TableHead className="text-right">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {txs.map((t: any) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateFR(t.transactionDate)}</TableCell>
                    <TableCell className="max-w-[240px] truncate font-medium">{t.description ?? "—"}</TableCell>
                    <TableCell><Badge variant={t.type === "INCOME" ? "success" : t.type === "EXPENSE" ? "destructive" : "outline"}>{transactionLabel(t.type)}</Badge></TableCell>
                    <TableCell className={`text-right font-bold tabular ${t.type === "INCOME" ? "text-positive" : t.type === "EXPENSE" ? "text-negative" : ""}`}>
                      {t.type === "EXPENSE" ? "−" : t.type === "INCOME" ? "+" : ""}{formatEuro(t.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
