"use client";
// Mes comptes — CRUD complet (création, modification, archivage/restauration) + transferts.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Plus, ArrowLeftRight, Wallet, Landmark, Coins, TrendingUp, ShieldCheck, Pencil, Archive, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const ACCOUNT_META: Record<string, { label: string; icon: any }> = {
  CURRENT: { label: "Compte courant", icon: Wallet },
  SAVINGS: { label: "Épargne", icon: Landmark },
  CASH: { label: "Espèces", icon: Coins },
  SECONDARY: { label: "Secondaire", icon: TrendingUp },
  OTHER: { label: "Autre", icon: ShieldCheck },
};

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any | null>(null); // compte en cours de modification
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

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
    } catch { /* session gérée par l'intercepteur */ }
  }
  useEffect(() => { load(); }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: any = {
      name: fd.get("name"), type: fd.get("type"),
      initialBalance: String(fd.get("initialBalance") ?? "0").replace(",", "."),
      description: (fd.get("description") as string) || undefined,
    };
    try {
      if (editingAccount) await api.updateAccount(editingAccount.id, body);
      else await api.createAccount(body);
      setShowCreate(false); setEditingAccount(null); setMsg({ ok: true, text: editingAccount ? "Compte modifié ✔" : "Compte créé ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Opération impossible." }); }
  }

  function openEdit(a: any) { setEditingAccount(a); setShowCreate(true); }

  async function onArchive(a: any) {
    try { await api.archiveAccount(a.id); setArchivingId(null); setMsg({ ok: true, text: "Compte archivé (l'historique est conservé)." }); load(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Archivage impossible." }); }
  }

  async function onRestore(a: any) {
    try { await api.restoreAccount(a.id); setMsg({ ok: true, text: "Compte restauré ✔" }); load(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Restauration impossible." }); }
  }

  async function onTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (fd.get("source") === fd.get("target")) { setMsg({ ok: false, text: "Choisissez deux comptes différents." }); return; }
    try {
      await api.transfer({ sourceAccountId: fd.get("source"), destinationAccountId: fd.get("target"), amount: String(fd.get("amount")).replace(",", "."), transactionDate: fd.get("date") as string, description: (fd.get("description") as string) || undefined });
      setShowTransfer(false); setMsg({ ok: true, text: "Transfert effectué ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Transfert impossible." }); }
  }

  const total = Object.entries(balances).reduce((s, [id, v]) => s + v, 0);

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Mes comptes</h1>
            <p className="mt-1 text-sm text-muted-foreground">Solde consolidé : <strong className="text-foreground tabular">{formatEuro(total)}</strong></p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowTransfer(true)} disabled={accounts.filter((a) => !a.archivedAt).length < 2}><ArrowLeftRight className="h-4 w-4" aria-hidden /> Transfert</Button>
            <Button onClick={() => { setEditingAccount(null); setShowCreate(true); }}><Plus className="h-4 w-4" aria-hidden /> Nouveau compte</Button>
          </div>
        </div>

        {msg && <div role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{msg.text}</div>}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.length === 0 && <p className="text-sm text-muted-foreground">Aucun compte pour le moment. Créez votre premier compte.</p>}
          {accounts.map((a, i) => {
            const meta = ACCOUNT_META[a.type] ?? ACCOUNT_META.OTHER;
            const Icon = meta.icon;
            const archived = !!a.archivedAt;
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.4 }}>
                <Card className={`p-5 ${archived ? "opacity-70" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{meta.label}</p>
                      <h2 className="mt-0.5 truncate text-lg font-bold">{a.name}</h2>
                      {archived && <Badge variant="outline" className="mt-1">Archivé</Badge>}
                    </div>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-lift ${archived ? "bg-muted text-muted-foreground" : "gradient-primary text-primary-foreground shadow-glow"}`}>
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                  </div>

                  {!archived && (
                    <>
                      <p className="mt-4 text-3xl font-extrabold tabular">{formatEuro(balances[a.id] ?? Number(a.initialBalance))}</p>
                      {a.description && <p className="mt-1 truncate text-xs text-muted-foreground">{a.description}</p>}
                    </>
                  )}

                  {/* Actions CRUD */}
                  <div className="mt-4 flex gap-1.5">
                    <Button variant="ghost" size="icon" aria-label={`Modifier ${a.name}`} onClick={() => openEdit(a)} className="h-8 w-8 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></Button>
                    {archived ? (
                      <Button variant="ghost" size="icon" aria-label={`Restaurer ${a.name}`} onClick={() => onRestore(a)} className="h-8 w-8 text-muted-foreground hover:text-success"><RotateCcw className="h-4 w-4" /></Button>
                    ) : (
                      <Button variant="ghost" size="icon" aria-label={`Archiver ${a.name}`} onClick={() => setArchivingId(a.id)} className="h-8 w-8 text-muted-foreground hover:text-warning"><Archive className="h-4 w-4" /></Button>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>

        {/* Modal création / modification compte */}
        <Dialog open={showCreate} onOpenChange={(v) => { setShowCreate(v); if (!v) setEditingAccount(null); }}>
          <DialogContent title={editingAccount ? "Modifier le compte" : "Nouveau compte"} description="Les comptes en devises différentes ne sont pas gérés en V1 (EUR uniquement)." className="max-w-xl">
            <form key={editingAccount?.id ?? "new"} onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="acc-name">Nom *</Label><Input id="acc-name" name="name" required defaultValue={editingAccount?.name ?? ""} placeholder="Ex. Compte courant" /></div>
              <div><Label htmlFor="acc-type">Type *</Label>
                <Select id="acc-type" name="type" defaultValue={editingAccount?.type ?? "CURRENT"}>
                  <option value="CURRENT">Compte courant</option><option value="SAVINGS">Livret / épargne</option>
                  <option value="CASH">Espèces</option><option value="SECONDARY">Secondaire</option><option value="OTHER">Autre</option>
                </Select>
              </div>
              <div><Label htmlFor="acc-init">Solde initial (EUR)</Label><Input id="acc-init" name="initialBalance" inputMode="decimal" defaultValue={editingAccount ? String(editingAccount.initialBalance).replace(/\.?0+$/, "") : "0.00"} /></div>
              <div className="sm:col-span-2"><Label htmlFor="acc-desc">Description</Label><Input id="acc-desc" name="description" defaultValue={editingAccount?.description ?? ""} /></div>
              <Button type="submit" className="sm:col-span-2">{editingAccount ? "Enregistrer les modifications" : "Créer le compte"}</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal transfert */}
        <Dialog open={showTransfer} onOpenChange={setShowTransfer}>
          <DialogContent title="Transfert entre comptes" description="Le transfert débite la source et crédite la destination (RG-004) — sans impact sur revenus/dépenses." className="max-w-xl">
            <form onSubmit={onTransfer} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="tr-src">Compte source *</Label>
                <Select id="tr-src" name="source" required defaultValue="">
                  <option value="" disabled>Choisir…</option>
                  {accounts.filter((a) => !a.archivedAt).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              </div>
              <div><Label htmlFor="tr-dst">Compte destination *</Label>
                <Select id="tr-dst" name="target" required defaultValue="">
                  <option value="" disabled>Choisir…</option>
                  {accounts.filter((a) => !a.archivedAt).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              </div>
              <div><Label htmlFor="tr-amt">Montant (EUR) *</Label><Input id="tr-amt" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" /></div>
              <div><Label htmlFor="tr-date">Date *</Label><Input id="tr-date" name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></div>
              <div className="sm:col-span-2"><Label htmlFor="tr-desc">Description</Label><Input id="tr-desc" name="description" placeholder="Ex. Virement mensuel" /></div>
              <Button type="submit" className="sm:col-span-2">Effectuer le transfert</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirmation d'archivage */}
        <ConfirmDialog open={!!archivingId} onOpenChange={(v) => !v && setArchivingId(null)}
          title="Archiver ce compte ?" description="Le compte disparaît de la vue principale mais l'historique de ses transactions est conservé. Vous pourrez le restaurer à tout moment."
          confirmLabel="Archiver" destructive={false} onConfirm={async () => { const a = accounts.find((x) => x.id === archivingId); if (a) await onArchive(a); }}>
        </ConfirmDialog>
      </motion.div>
    </AppShell>
  );
}
