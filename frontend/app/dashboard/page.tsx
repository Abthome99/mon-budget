"use client";
// Tableau de bord (4.2) : solde total, revenus/dépenses du mois, reste à vivre,
// budgets consommés, dernières transactions + graphiques Recharts.
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { api } from "@/lib/api";
import { formatEuro, formatDateFR, transactionLabel } from "@/lib/format";
import { Card, StatCard } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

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
      } catch { /* session expirée gérée par le client API */ }
      finally { setLoading(false); }
    }
    load();
  }, []);

  if (loading) return <main className="p-8 text-slate-500">Chargement de votre situation financière...</main>;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Tableau de bord</h1>

        {/* Indicateurs financiers */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Solde total" value={formatEuro(overview?.totalBalance ?? 0)} />
          <StatCard label="Revenus du mois" value={formatEuro(overview?.income ?? 0)} tone="positive" />
          <StatCard label="Depenses du mois" value={formatEuro(overview?.expenses ?? 0)} tone="negative" />
          <StatCard label="Reste a vivre" value={formatEuro(overview?.resteAVivre ?? 0)}
                    tone={(overview?.resteAVivre ?? 0) >= 0 ? "positive" : "negative"} />
        </div>

        {/* Graphiques */}
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <Card title="Evolution des revenus / depenses (12 mois)">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={evolution}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${v} EUR`} tick={{ fontSize: 11 }} width={70} />
                <Tooltip formatter={(v: any) => formatEuro(v)} />
                <Legend />
                <Bar dataKey="income" name="Revenus" fill="#16A34A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Depenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card title="Budgets en cours">
            {budgets.length === 0 ? (
              <p className="text-sm text-slate-500">Aucun budget actif. <Link href="/budgets" className="text-indigo-600 underline">Creer un budget</Link></p>
            ) : budgets.map((b) => {
              const pct = Math.min(100, b.consumptionPct ?? 0);
              // Couleurs cohérentes SANS dépendre uniquement de la couleur (texte + icône).
              const status = (b.consumptionPct ?? 0) >= 100 ? "Depasse" : (b.consumptionPct ?? 0) >= 80 ? "Alerte" : "OK";
              return (
                <div key={b.id} className="mb-3">
                  <div className="flex justify-between text-sm">
                    <span>{b.category?.name ?? b.name}</span>
                    <span className={status === "Depasse" ? "text-red-600 font-semibold" : status === "Alerte" ? "text-amber-600 font-semibold" : ""}>
                      {pct.toFixed(1)} % - {status}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-slate-200">
                    <div className={`h-2 rounded-full ${pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-indigo-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </Card>
        </div>

        {/* Dernières transactions */}
        <Card title="Dernieres operations" action={<Link href="/transactions" className="text-sm text-indigo-600 hover:underline">Tout voir</Link>}>
          {txs.length === 0 ? <p className="text-sm text-slate-500">Aucune transaction enregistree.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="pb-2">Date</th><th className="pb-2">Libelle</th><th className="pb-2">Type</th><th className="pb-2 text-right">Montant</th></tr></thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-3 text-slate-500">{formatDateFR(t.transactionDate)}</td>
                    <td className="py-2 pr-3">{t.description ?? "-"}</td>
                    <td className="py-2 pr-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{transactionLabel(t.type)}</span></td>
                    <td className={`py-2 text-right font-semibold ${t.type === "INCOME" ? "text-emerald-600" : t.type === "EXPENSE" ? "text-red-600" : ""}`}>
                      {t.type === "EXPENSE" ? "-" : t.type === "INCOME" ? "+" : ""}{formatEuro(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </main>
    </div>
  );
}
