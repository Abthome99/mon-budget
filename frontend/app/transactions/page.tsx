"use client";
// Liste des transactions : filtres période/compte/catégorie/type, recherche, ajout et suppression.
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatEuro, formatDateFR, transactionLabel } from "@/lib/format";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function TransactionsPage() {
  const [data, setData] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [filters, setFilters] = useState<Record<string, string>>({ limit: "50", page: "1" });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => { api.accounts().then(setAccounts).catch(() => {}); api.categories().then(setCategories).catch(() => {}); }, []);
  useEffect(() => { load(); }, [filters]);

  async function load() {
    try { setData(await api.transactions(filters)); } catch { /* géré par l'intercepteur */ }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.createTransaction({
      type: fd.get("type"), amount: fd.get("amount"), accountId: fd.get("accountId"),
      categoryId: fd.get("categoryId") || undefined, transactionDate: fd.get("transactionDate"),
      description: fd.get("description") || undefined,
    });
    setShowForm(false); load();
  }

  async function onDelete(id: string) {
    if (!confirm("Supprimer cette operation ? Les indicateurs seront recalcules.")) return;
    await api.deleteTransaction(id); load();
  }

  const items = data?.items ?? [];
  const page = Number(data?.page ?? 1); const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (Number(filters.limit) || 50)));

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Transactions</h1>
          <button onClick={() => setShowForm(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Ajouter</button>
        </div>

        {showForm && (
          <Card title="Nouvelle transaction">
            <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
              <label>Type
                <select name="type" required className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  <option value="INCOME">Revenu</option><option value="EXPENSE">Depense</option><option value="TRANSFER">Transfert</option>
                </select>
              </label>
              <label>Montant (EUR)
                <input name="amount" type="text" inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" placeholder="85.50" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
              </label>
              <label>Compte
                <select name="accountId" required className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </label>
              <label>Catégorie
                <select name="categoryId" className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  <option value="">Aucune</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label>Date
                <input name="transactionDate" type="date" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
              </label>
              <label>Libelle
                <input name="description" placeholder="Ex. Courses Carrefour" className="mt-1 w-full rounded-lg border border-slate-300 p-2" />
              </label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Enregistrer</button>
            </form>
          </Card>
        )}

        {/* Filtres */}
        <div className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <input type="date" onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))} placeholder="Du" className="rounded-lg border border-slate-300 p-2 text-sm" />
          <input type="date" onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))} placeholder="Au" className="rounded-lg border border-slate-300 p-2 text-sm" />
          <select onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))} className="rounded-lg border border-slate-300 p-2 text-sm">
            <option value="">Tous types</option><option value="INCOME">Revenus</option><option value="EXPENSE">Depenses</option><option value="TRANSFER">Transferts</option>
          </select>
          <input placeholder="Rechercher..." onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} className="rounded-lg border border-slate-300 p-2 text-sm" />
        </div>

        {/* Tableau (responsive : cartes sur mobile via overflow-x) */}
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Libelle</th><th className="pb-2 pr-3">Categorie</th><th className="pb-2 pr-3">Compte</th><th className="pb-2 pr-3">Type</th><th className="pb-2 text-right">Montant</th><th /></tr></thead>
              <tbody>
                {items.length === 0 ? (<tr><td colSpan={7} className="py-6 text-center text-slate-500">Aucune transaction.</td></tr>) :
                  items.map((t: any) => (
                    <tr key={t.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-3 text-slate-500">{formatDateFR(t.transactionDate)}</td>
                      <td className="max-w-[200px] truncate pr-3">{t.description ?? "-"}</td>
                      <td className="pr-3 text-slate-500">{t.category?.name ?? "-"}</td>
                      <td className="pr-3 text-slate-500">{t.account?.name ?? "-"}</td>
                      <td className="pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs ${t.status === "PENDING" ? "bg-amber-100 text-amber-700" : t.type === "INCOME" ? "bg-emerald-100 text-emerald-700" : t.type === "EXPENSE" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                          {transactionLabel(t.type)}{t.status === "PENDING" ? " (a verifier)" : ""}{t.source === "IMPORT" ? " · import" : ""}
                        </span>
                      </td>
                      <td className={`py-2 text-right font-semibold ${t.type === "INCOME" ? "text-emerald-600" : t.type === "EXPENSE" ? "text-red-600" : ""}`}>
                        {t.type === "EXPENSE" ? "-" : t.type === "INCOME" ? "+" : ""}{formatEuro(t.amount)}
                      </td>
                      <td className="pl-3"><button onClick={() => onDelete(t.id)} aria-label="Supprimer" className="text-slate-400 hover:text-red-600">✕</button></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-slate-500">{data?.total ?? 0} operations</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setFilters((f) => ({ ...f, page: String(page - 1) }))} className="rounded-lg border px-3 py-1 disabled:opacity-40">Precedent</button>
              <span className="py-1">{page} / {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setFilters((f) => ({ ...f, page: String(page + 1) }))} className="rounded-lg border px-3 py-1 disabled:opacity-40">Suivant</button>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
