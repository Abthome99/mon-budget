"use client";
// Statistiques et rapports : revenus/depenses du mois, taux d'epargne, exports CSV/PDF.
import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { Card, StatCard } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function ReportsPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<any>(null);
  const [evolution, setEvolution] = useState<any[]>([]);

  useEffect(() => { load(); api.statsEvolution().then(setEvolution).catch(() => {}); }, [year, month]);

  async function load() { try { setReport(await api.monthlyReport(year, month)); } catch { /* session */ } }

  const monthsFR = ["Jan", "Fev", "Mar", "Avr", "Mai", "Jun", "Jul", "Aou", "Sep", "Oct", "Nov", "Dec"];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Statistiques et rapports</h1>

        {/* Sélecteur de période */}
        <div className="mb-6 flex flex-wrap gap-3">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-lg border border-slate-300 p-2 text-sm">
            {monthsFR.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
          </select>
          <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24 rounded-lg border border-slate-300 p-2 text-sm" />
          <button onClick={() => { const l = window.open(`${process.env.NEXT_PUBLIC_API_URL ?? ""}/api/reports/monthly/pdf?year=${year}&month=${month}`, "_blank"); if (!l) alert("Autorisez les popups pour telecharger le PDF."); }} className="rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50">⬇ Rapport PDF</button>
          <a href={`${process.env.NEXT_PUBLIC_API_URL ?? ""}/api/transactions/export`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">⬇ Export CSV</a>
        </div>

        {report && (
          <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Revenus" value={formatEuro(report.income)} tone="positive" />
              <StatCard label="Depenses" value={formatEuro(report.expenses)} tone="negative" />
              <StatCard label="Reste a vivre" value={formatEuro(report.income - report.expenses)} />
              <StatCard label="Taux d'epargne" value={report.savingsRatePct === null ? "Non calculable" : `${report.savingsRatePct} %`} tone={(report.savingsRatePct ?? 0) >= 0 ? "positive" : "negative"} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title={`Depenses par categorie - ${report.period}`}>
                {report.expensesByCategory.length === 0 ? <p className="text-sm text-slate-500">Aucune depense ce mois-ci.</p> : (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={report.expensesByCategory} layout="vertical" margin={{ left: 20 }}>
                      <XAxis type="number" tickFormatter={(v) => `${v}`} />
                      <YAxis type="category" dataKey="category" width={90} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: any) => formatEuro(v)} />
                      <Bar dataKey="total" fill="#6366F1" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </Card>

              <Card title="Remboursements (identifies separement - regle 7.6)">
                <p className="text-sm text-slate-500">{report.refunds.count} operation(s) pour un total de</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">{formatEuro(report.refunds.total)}</p>
              </Card>
            </div>

            {evolution.length > 0 && (
              <div className="mt-4">
                <Card title="Evolution sur 12 mois">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={evolution.map((e) => ({ ...e, month: monthsFR[new Date(e.month + "-01").getMonth()] }))}>
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis width={70} />
                      <Tooltip formatter={(v: any) => formatEuro(v)} />
                      <Legend />
                      <Bar dataKey="income" name="Revenus" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Depenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
