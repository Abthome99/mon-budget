"use client";
// Statistiques — MÊMES appels API (statsEvolution, monthlyReport) + exports PDF/CSV existants.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Download, FileText, TrendingUp, TrendingDown, PiggyBank } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from "recharts";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/StatCard";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const MONTHS_FR = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

export default function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<any>(null);
  const [evolution, setEvolution] = useState<any[]>([]);

  useEffect(() => { api.statsEvolution().then(setEvolution).catch(() => {}); }, []);
  useEffect(() => { load(); }, [year, month]);

  async function load() { try { setReport(await api.monthlyReport(year, month)); } catch { /* session */ } }

  const pdfUrl = `${process.env.NEXT_PUBLIC_API_URL ?? ""}/api/reports/monthly/pdf?year=${year}&month=${month}`;
  const csvUrl = `${process.env.NEXT_PUBLIC_API_URL ?? ""}/api/transactions/export`;

  const chartData = evolution.map((e) => ({ ...e, label: MONTHS_FR[new Date(`${e.month}-01`).getMonth()] ?? e.month }));

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Statistiques & rapports</h1>
            <p className="mt-1 text-sm text-muted-foreground">Analysez vos finances mois par mois et exportez vos données.</p>
          </div>
          <div className="flex gap-2">
            <a href={csvUrl} target="_blank" rel="noopener noreferrer"><Button variant="outline"><Download className="h-4 w-4" aria-hidden /> Export CSV</Button></a>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer"><Button><FileText className="h-4 w-4" aria-hidden /> Rapport PDF</Button></a>
          </div>
        </div>

        {/* Sélecteur de période */}
        <Card className="mt-5 flex flex-wrap items-end gap-3 p-4">
          <div><label htmlFor="rp-month" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Mois</label>
            <Select id="rp-month" value={String(month)} onChange={(e) => setMonth(Number(e.target.value))} className="w-32">
              {MONTHS_FR.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </Select>
          </div>
          <div><label htmlFor="rp-year" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">Année</label>
            <Input id="rp-year" type="number" value={String(year)} onChange={(e) => setYear(Number(e.target.value))} className="w-28" min={2000} max={2100} />
          </div>
        </Card>

        {report && (
          <>
            {/* KPIs du mois */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Revenus" value={formatEuro(report.income)} icon={TrendingUp} tone="positive" delay={0} />
              <StatCard label="Dépenses" value={formatEuro(report.expenses)} icon={TrendingDown} tone="negative" delay={0.08} />
              <StatCard label="Reste à vivre" value={formatEuro(report.income - report.expenses)} icon={PiggyBank} tone={(report.income - report.expenses) >= 0 ? "positive" : "negative"} delay={0.16} />
              <StatCard label="Taux d’épargne" value={report.savingsRatePct === null ? "Non calculable" : `${report.savingsRatePct} %`} icon={BarChart3} tone={(report.savingsRatePct ?? 0) >= 0 ? "positive" : "negative"} delay={0.24} />
            </div>

            {/* Dépenses par catégorie */}
            <Card className="mt-5">
              <CardHeader><CardTitle>Dépenses par catégorie — {report.period}</CardTitle></CardHeader>
              <CardContent>
                {report.expensesByCategory.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Aucune dépense ce mois-ci.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(220, report.expensesByCategory.length * 38 + 40)}>
                    <BarChart data={report.expensesByCategory} layout="vertical" margin={{ left: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border/60" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="category" width={95} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v: any) => formatEuro(v)} contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 12 }} cursor={{ fill: "hsl(var(--accent) / 0.4)" }} />
                      <Bar dataKey="total" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} animationDuration={800} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {/* Remboursements séparés (7.6) */}
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-muted-foreground">Remboursements (identifiés séparément)</h3>
                <p className="mt-1 text-2xl font-extrabold tabular text-positive">{formatEuro(report.refunds.total)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{report.refunds.count} opération(s) ce mois-ci</p>
              </Card>

              {/* Évolution 12 mois */}
              {evolution.length > 0 && (
                <Card className="p-5">
                  <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Évolution sur 12 mois</h3>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={chartData} margin={{ left: -18 }}>
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(v: any) => formatEuro(v)} contentStyle={{ borderRadius: 12, border: "1px solid hsl(var(--border))", fontSize: 11 }} cursor={{ fill: "hsl(var(--accent) / 0.4)" }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                      <Bar dataKey="income" name="Revenus" fill="hsl(var(--success))" radius={[3, 3, 0, 0]} animationDuration={700} />
                      <Bar dataKey="expenses" name="Dépenses" fill="hsl(var(--destructive))" radius={[3, 3, 0, 0]} animationDuration={900} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              )}
            </div>
          </>
        )}
      </motion.div>
    </AppShell>
  );
}
