"use client";
// Objectifs d'épargne : cible, contributions, progression. Un objectif ne crée pas d'argent (RG-006).
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function SavingsPage() {
  const [goals, setGoals] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [activeGoal, setActiveGoal] = useState<string | null>(null);

  useEffect(() => { load(); }, []);
  async function load() { try { setGoals(await api.savingsGoals()); } catch { /* session */ } }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.createSavingsGoal({ name: fd.get("name"), targetAmount: Number(fd.get("target")), targetDate: (fd.get("targetDate") as string) || undefined });
    setShowForm(false); load();
  }

  async function onContribute(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.addContribution(activeGoal!, { amount: Number(fd.get("amount")), contributionDate: fd.get("date") as string });
    setActiveGoal(null); load();
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Mon epargne</h1>
          <button onClick={() => setShowForm(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Objectif</button>
        </div>

        {showForm && (
          <Card title="Nouvel objectif" action={<button onClick={() => setShowForm(false)} aria-label="Fermer" className="text-slate-400 hover:text-red-600">✕</button>}>
            <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
              <label>Nom<input name="name" placeholder="Vacances 2027" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Montant cible (EUR)<input name="target" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Date limite (facultatif)<input name="targetDate" type="date" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Creer</button>
            </form>
          </Card>
        )}

        {goals.length === 0 ? <p className="text-slate-500">Aucun objectif d&apos;epargne pour le moment.</p> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((g) => (
              <Card key={g.id}>
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="font-semibold">{g.name}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${g.status === "COMPLETED" ? "bg-emerald-100 text-emerald-700" : g.status === "ARCHIVED" ? "bg-slate-100 text-slate-500" : "bg-indigo-100 text-indigo-700"}`}>
                    {g.status === "COMPLETED" ? "Atteint 🎉" : g.status}
                  </span>
                </div>
                <p className="text-sm text-slate-500">Cible : {formatEuro(g.targetAmount)} · Econmise : {formatEuro(g.saved ?? 0)}</p>
                <div className="mt-2 h-2 rounded-full bg-slate-200">
                  <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${Math.min(100, g.progressPct ?? 0)}%` }} />
                </div>
                <p className="mt-2 text-sm font-semibold text-emerald-600">{(g.progressPct ?? 0).toFixed(1)} %</p>
                {g.status === "ACTIVE" && (
                  <button onClick={() => setActiveGoal(g.id)} className="mt-3 w-full rounded-lg border border-indigo-300 py-1.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50">
                    Ajouter une contribution
                  </button>
                )}
              </Card>
            ))}
          </div>
        )}

        {activeGoal && (
          <Card title="Nouvelle contribution" action={<button onClick={() => setActiveGoal(null)} aria-label="Fermer" className="text-slate-400 hover:text-red-600">✕</button>}>
            <form onSubmit={onContribute} className="grid gap-3 sm:grid-cols-2">
              <label>Montant (EUR)<input name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Date<input name="date" type="date" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Enregistrer</button>
            </form>
          </Card>
        )}
      </main>
    </div>
  );
}
