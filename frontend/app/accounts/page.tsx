"use client";
// Gestion des comptes : création, solde, transfert interne (RG-004).
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);

  async function load() {
    try {
      const accs = await api.accounts();
      setAccounts(accs);
      const bal: Record<string, number> = {};
      await Promise.all(accs.map(async (a) => {
        if (a.archivedAt) return;
        const r = await api.accountBalance(a.id).catch(() => ({ balance: Number(a.initialBalance) }));
        bal[a.id] = r.balance;
      }));
      setBalances(bal);
    } catch { /* session */ }
  }
  useEffect(() => { load(); }, []);

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.createAccount({ name: fd.get("name"), type: fd.get("type"), initialBalance: String(fd.get("initialBalance") ?? "0.00").replace(",", "."), description: (fd.get("description") as string) || undefined });
    setShowCreate(false); load();
  }

  async function onTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.transfer({ sourceAccountId: fd.get("source"), destinationAccountId: fd.get("target"), amount: String(fd.get("amount")).replace(",", "."), transactionDate: fd.get("date") as string, description: (fd.get("description") as string) || undefined });
    setShowTransfer(false); load();
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <div className="mb-6 flex flex-wrap gap-2">
          <h1 className="mr-auto text-2xl font-bold text-slate-900">Mes comptes</h1>
          <button onClick={() => setShowCreate(true)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">+ Compte</button>
          <button onClick={() => setShowTransfer(true)} disabled={accounts.length < 2} className="rounded-lg border border-indigo-300 bg-white px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50">↔ Transfert</button>
        </div>

        {showCreate && (
          <Card title="Nouveau compte" action={<button onClick={() => setShowCreate(false)} aria-label="Fermer" className="text-slate-400 hover:text-red-600">✕</button>}>
            <form onSubmit={onCreate} className="grid gap-3 sm:grid-cols-2">
              <label>Nom<input name="name" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Type
                <select name="type" className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  <option value="CURRENT">Compte courant</option><option value="SAVINGS">Epargne (Livret)</option>
                  <option value="CASH">Especes</option><option value="SECONDARY">Secondaire</option><option value="OTHER">Autre</option>
                </select>
              </label>
              <label>Solde initial (EUR)<input name="initialBalance" defaultValue="0.00" inputMode="decimal" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Description<input name="description" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Creer le compte</button>
            </form>
          </Card>
        )}

        {showTransfer && (
          <Card title="Transfert entre comptes" action={<button onClick={() => setShowTransfer(false)} aria-label="Fermer" className="text-slate-400 hover:text-red-600">✕</button>}>
            <form onSubmit={onTransfer} className="grid gap-3 sm:grid-cols-2">
              <label>Compte source (debit)
                <select name="source" required className="mt-1 w-full rounded-lg border border-slate-300 p-2">{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              </label>
              <label>Compte destination (credit)
                <select name="target" required className="mt-1 w-full rounded-lg border border-slate-300 p-2">{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
              </label>
              <label>Montant (EUR)<input name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Date<input name="date" type="date" required className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Transferer</button>
            </form>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <Card key={a.id}>
              <p className="text-sm text-slate-500">{a.type === "CURRENT" ? "Compte courant" : a.type === "SAVINGS" ? "Livret / epargne" : a.type === "CASH" ? "Especes" : a.type === "SECONDARY" ? "Secondaire" : "Autre"}</p>
              <h2 className="mt-1 text-lg font-semibold">{a.name}</h2>
              <p className="mt-2 text-2xl font-bold">{a.archivedAt ? "(archive)" : formatEuro(balances[a.id] ?? Number(a.initialBalance))}</p>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
