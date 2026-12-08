"use client";
// Transactions — CRUD complet (création, modification, suppression) comme Firefly III.
// Mêmes appels API : createTransaction / updateTransaction (PATCH) / deleteTransaction.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Plus, FilterX, ArrowUpRight, ArrowDownLeft, Repeat, Pencil, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro, formatDateFR, transactionLabel } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export default function TransactionsPage() {
  const [data, setData] = useState<any>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [envelopes, setEnvelopes] = useState<any[]>([]); // enveloppes Kakeibo (§A)
  const [filters, setFilters] = useState<Record<string, string>>({ limit: "50", page: "1" });
  const [showForm, setShowForm] = useState(false);
  const [editingTx, setEditingTx] = useState<any | null>(null); // transaction en cours de modification
  const [formType, setFormType] = useState<string>("EXPENSE");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    api.accounts().then(setAccounts).catch(() => {});
    api.categories().then(setCategories).catch(() => {});
    api.envelopes().then(setEnvelopes).catch(() => {}); // enveloppes Kakeibo
  }, []);
  useEffect(() => { load(); }, [filters]);

  async function load() {
    try { setData(await api.transactions(filters)); setMsg(null); } catch (e: any) { setMsg({ type: "err", text: e.message ?? "Impossible de charger." }); }
  }

  function set(k: string, v: string) { setFilters((f) => ({ ...f, [k]: v, ...(k !== "page" ? { page: "1" } : {}) })); }

  function openCreate() { setEditingTx(null); setFormType("EXPENSE"); setShowForm(true); }
  function openEdit(t: any) { setEditingTx(t); setFormType(t.type ?? "EXPENSE"); setShowForm(true); }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload: any = {
      type: fd.get("type"), amount: String(fd.get("amount")).replace(",", "."), accountId: fd.get("accountId"),
      categoryId: (fd.get("categoryId") as string) || undefined,
      envelopeId: (fd.get("envelopeId") as string) || undefined, // enveloppe Kakeibo (§A)
      destinationAccountId: fd.get("type") === "TRANSFER" ? ((fd.get("destinationAccountId") as string) || undefined) : undefined,
      transactionDate: fd.get("transactionDate") as string,
      description: (fd.get("description") as string) || undefined,
    };
    if (!payload.destinationAccountId && payload.type === "TRANSFER") { setMsg({ type: "err", text: "Un compte destination est obligatoire pour un transfert." }); return; }
    try {
      if (editingTx) await api.updateTransaction(editingTx.id, payload);
      else await api.createTransaction(payload);
      setShowForm(false); setEditingTx(null); load();
      setMsg({ type: "ok", text: editingTx ? "Transaction modifiée ✔" : "Transaction enregistrée ✔" });
    } catch (err: any) { setMsg({ type: "err", text: err.message ?? "Enregistrement impossible." }); }
  }

  const items = data?.items ?? [];
  const page = Number(data?.page ?? 1);
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (Number(filters.limit) || 50)));

  const typeIcon = (t: string) => t === "INCOME" ? ArrowUpRight : t === "EXPENSE" ? ArrowDownLeft : Repeat;
  const TypeIcon = ({ t }: { t: string }) => {
    const Icon = typeIcon(t);
    return <Icon className={`h-4 w-4 ${t === "INCOME" ? "text-positive" : t === "EXPENSE" ? "text-negative" : "text-muted-foreground"}`} aria-hidden />;
  };

  const txDate = (t: any) => editingTx && t?.id === editingTx.id ? new Date(editingTx.transactionDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Transactions</h1>
            <p className="mt-1 text-sm text-muted-foreground">{data?.total ?? 0} opérations — ajout, modification et suppression possibles.</p>
          </div>
          <Button onClick={openCreate}><Plus className="h-4 w-4" aria-hidden /> Ajouter une opération</Button>
        </div>

        {msg && (
          <div role={msg.type === "err" ? "alert" : "status"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.type === "err" ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-success/30 bg-success/10 text-success"}`}>
            {msg.text}
          </div>
        )}

        {/* Filtres */}
        <Card className="mt-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div><Label htmlFor="f-start">Du</Label><Input id="f-start" type="date" onChange={(e) => set("startDate", e.target.value)} /></div>
            <div><Label htmlFor="f-end">Au</Label><Input id="f-end" type="date" onChange={(e) => set("endDate", e.target.value)} /></div>
            <div><Label htmlFor="f-type">Type</Label>
              <Select id="f-type" onChange={(e) => set("type", e.target.value)}>
                <option value="">Tous les types</option>
                <option value="INCOME">Revenus</option><option value="EXPENSE">Dépenses</option><option value="TRANSFER">Transferts</option>
              </Select>
            </div>
            <div><Label htmlFor="f-search">Recherche</Label><Input id="f-search" placeholder="Libellé…" onChange={(e) => set("search", e.target.value)} /></div>
            <div className="flex items-end"><Button variant="outline" className="w-full gap-2" onClick={() => setFilters({ limit: "50", page: "1" })}><FilterX className="h-4 w-4" aria-hidden /> Réinitialiser</Button></div>
          </div>
        </Card>

        {/* Tableau */}
        <Card className="mt-4">
          <CardHeader><CardTitle>Toutes les opérations</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead><TableHead>Libellé</TableHead><TableHead>Catégorie</TableHead><TableHead>Enveloppe</TableHead>
                  <TableHead>Compte</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Montant</TableHead><TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="py-10 text-center text-sm text-muted-foreground">Aucune transaction ne correspond à vos filtres.</TableCell></TableRow>
                )}
                {items.map((t: any) => (
                  <motion.tr key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b border-border/50 last:border-0 hover:bg-accent/40 transition-colors">
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateFR(t.transactionDate)}</TableCell>
                    <TableCell className="max-w-[220px] truncate font-medium" title={t.description ?? ""}>{t.description ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{t.category?.name ?? "—"}</TableCell>
                    <TableCell className="max-w-[140px] truncate text-muted-foreground" title={t.envelope?.name ?? ""}>{t.envelope?.name ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{t.account?.name ?? "—"}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        <TypeIcon t={t.type} />
                        <Badge variant={t.type === "INCOME" ? "success" : t.type === "EXPENSE" ? "destructive" : "outline"}>{transactionLabel(t.type)}</Badge>
                        {t.status === "PENDING" && <Badge variant="warning">à vérifier</Badge>}
                        {t.source === "IMPORT" && <Badge variant="default">import</Badge>}
                      </span>
                    </TableCell>
                    <TableCell className={`text-right font-bold tabular ${t.type === "INCOME" ? "text-positive" : t.type === "EXPENSE" ? "text-negative" : ""}`}>
                      {t.type === "EXPENSE" ? "−" : t.type === "INCOME" ? "+" : ""}{formatEuro(t.amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="inline-flex gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Modifier ${t.description ?? t.id}`} onClick={() => openEdit(t)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Supprimer ${t.description ?? t.id}`} onClick={() => setDeleteId(t.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </span>
                    </TableCell>
                  </motion.tr>
                ))}
              </TableBody>
            </Table>

            {/* Pagination */}
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Page {page} / {totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => set("page", String(page - 1))}>Précédent</Button>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => set("page", String(page + 1))}>Suivant</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Formulaire ajout / modification (modal moderne, key = réinitialise les champs) */}
        <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) setEditingTx(null); }}>
          <DialogContent
            title={editingTx ? "Modifier la transaction" : "Nouvelle transaction"}
            description="Revenu, dépense ou transfert — montants en EUR."
            className="max-w-xl">
            <form key={editingTx?.id ?? "new"} onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="tx-type">Type *</Label>
                <Select id="tx-type" name="type" value={formType} onChange={(e) => setFormType(e.target.value as string)} required defaultValue="EXPENSE">
                  <option value="INCOME">Revenu</option><option value="EXPENSE">Dépense</option><option value="TRANSFER">Transfert</option>
                </Select>
              </div>
              <div><Label htmlFor="tx-amount">Montant (EUR) *</Label>
                <Input id="tx-amount" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$"
                  defaultValue={editingTx ? String(editingTx.amount).replace(".00", "").replace(/\.?0+$/, "") : ""} placeholder="85.50" />
              </div>
              <div><Label htmlFor="tx-account">Compte *</Label>
                <Select id="tx-account" name="accountId" required defaultValue={editingTx?.accountId ?? ""}>
                  <option value="" disabled>Choisir…</option>
                  {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              </div>
              {formType === "TRANSFER" && (
                <div><Label htmlFor="tx-dest">Compte destination *</Label>
                  <Select id="tx-dest" name="destinationAccountId" required defaultValue={editingTx?.destinationAccountId ?? ""}>
                    <option value="" disabled>Choisir…</option>
                    {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </Select>
                </div>
              )}
              <div><Label htmlFor="tx-date">Date *</Label><Input id="tx-date" name="transactionDate" type="date" required defaultValue={editingTx ? new Date(editingTx.transactionDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)} /></div>
              <div><Label htmlFor="tx-cat">Catégorie</Label>
                <Select id="tx-cat" name="categoryId" defaultValue={editingTx?.categoryId ?? ""}>
                  <option value="">— aucune —</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2"><Label htmlFor="tx-env">Enveloppe (Kakeibo, facultatif)</Label>
                <Select id="tx-env" name="envelopeId" defaultValue={editingTx?.envelopeId ?? ""}>
                  <option value="">— aucune —</option>
                  {envelopes.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2"><Label htmlFor="tx-desc">Libellé</Label><Input id="tx-desc" name="description" defaultValue={editingTx?.description ?? ""} placeholder="Ex. Courses Carrefour" /></div>
              <Button type="submit" className="sm:col-span-2">{editingTx ? "Enregistrer les modifications" : "Enregistrer la transaction"}</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirmation de suppression */}
        <ConfirmDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}
          title="Supprimer cette transaction ?" description="Cette action est irréversible. Les indicateurs seront recalculés automatiquement."
          confirmLabel="Supprimer" onConfirm={async () => { if (deleteId) { await api.deleteTransaction(deleteId); load(); } }}>
        </ConfirmDialog>
      </motion.div>
    </AppShell>
  );
}
