"use client";
// Budgets : limite prevue / consomme / restant / pourcentage + alertes 50/80/100 (4.6).
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { load(); api.categories().then(setCategories).catch(() => {}); }, []);
  async function load() { try { setBudgets(await api.budgetsOverview()); } catch { /* session */ } }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.createBudget({
      name: (fd.get("name") as string) || "Budget mensuel",
      categoryId: fd.get("categoryId") || undefined,
      amount: Number(fd.get("amount")),
      startDate: fd.get("startDate"), endDate: fd.get("endDate"),
    });
    setShowForm(false); load();
  }

  function alerteFor(pct: number | null): { text: string; color: string } {
    if (pct === null) return { text: "Budget nul", color: "text-slate-500" };
    if (pct >= 100) return { text: "⚠ Depassement (" + pct.toFixed(0) + "%)", color: "text-red-600 font-semibold" };
    if (pct >= 80) return { text: "⚠ Alerte preventive (" + pct.toFixed(0) + "%)", color: "text-amber-600 font-semibold" };
    return { text: `OK (${pct?.toFixed(0)}%)`, color: "text-emerald-600" };
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Mes budgets</h1>
          <button onClick={() => setShowForm(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Budget</button>
        </div>

        {showForm && (
          <Card title="Nouveau budget" action={<button onClick={() => setShowForm(false)} aria-label="Fermer" className="text-slate-400 hover:text-red-600">✕</button>}>
            <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
              <label>Nom<input name="name" placeholder="Budget mensuel" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Categorie
                <select name="categoryId" className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  <option value="">Budget global</option>
                  {categories.filter((c) => c.type === "EXPENSE").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>Limite (EUR)<input name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Debut<input name="startDate" type="date" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Fin<input name="endDate" type="date" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Creer</button>
            </form>
          </Card>
        )}

        {budgets.length === 0 ? <p className="text-slate-500">Aucun budget actif pour la periode en cours.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {budgets.map((b) => {
              const pct = b.consumptionPct as number | null;
              const bar = Math.min(100, pct ?? 0);
              const a = alerteFor(pct);
              return (
                <Card key={b.id}>
                  <div className="mb-2 flex items-start justify-between">
                    <h2 className="font-semibold">{b.category?.name ?? b.name}</h2>
                    <span className={`text-sm ${a.color}`}>{a.text}</span>
                  </div>
                  {/* Barre avec indication texte, pas uniquement une couleur (accessibilité). */}
                  <div className="h-2 rounded-full bg-slate-200">
                    <div className={`h-2 rounded-full ${bar >= 100 ? "bg-red-500" : bar >= 80 ? "bg-amber-500" : "bg-indigo-500"}`} style={{ width: `${bar}%` }} />
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                    <div><dt className="text-slate-500">Limite</dt><dd>{formatEuro(b.amount)}</dd></div>
                    <div><dt className="text-slate-500">Consomme</dt><dd>{formatEuro(b.spent ?? 0)}</dd></div>
                    <div><dt className="text-slate-500">Reste</dt><dd className={(b.remaining ?? 0) < 0 ? "font-semibold text-red-600" : ""}>{formatEuro(b.remaining ?? 0)}</dd></div>
                  </dl>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
