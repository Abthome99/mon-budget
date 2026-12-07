"use client";
// Mes budgets — CRUD complet (création, modification, suppression). Alertes 50/80/100 % conservées.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Plus, Pencil, Trash2, PiggyBank } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Card } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState<any | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { load(); api.categories().then(setCategories).catch(() => {}); }, []);

  async function load() { try { setBudgets(await api.budgets()); setMsg(null); } catch { /* session */ } }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: any = {
      name: (fd.get("name") as string) || undefined,
      categoryId: (fd.get("categoryId") as string) || null,
      amount: Number(String(fd.get("amount")).replace(",", ".")),
      startDate: fd.get("startDate"), endDate: fd.get("endDate"),
    };
    try {
      if (editingBudget) await api.updateBudget(editingBudget.id, body);
      else await api.createBudget(body);
      setShowForm(false); setEditingBudget(null); setMsg({ ok: true, text: editingBudget ? "Budget modifié ✔" : "Budget créé ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Opération impossible." }); }
  }

  async function onDelete() {
    if (!deleteId) return;
    try { await api.deleteBudget(deleteId); setDeleteId(null); setMsg({ ok: true, text: "Budget supprimé ✔" }); load(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Suppression impossible." }); }
  }

  function openEdit(b: any) { setEditingBudget(b); setShowForm(true); }

  function statusOf(pct: number | null): { label: string; variant: "success" | "warning" | "destructive" | "outline"; color: string } {
    if (pct === null) return { label: "Non calculable", variant: "outline", color: "bg-primary" };
    if (pct >= 100) return { label: "Dépassement", variant: "destructive", color: "bg-destructive" };
    if (pct >= 80) return { label: "Alerte préventive", variant: "warning", color: "bg-warning" };
    return { label: "Dans les clous", variant: "success", color: "bg-primary" };
  }

  const dateInput = (v: any, field: string) => v ? new Date(v).toISOString().slice(0, 10) : "";

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Mes budgets</h1>
            <p className="mt-1 text-sm text-muted-foreground">Ajoutez, modifiez et supprimez vos budgets — les dépenses validées sont comptabilisées (transferts exclus).</p>
          </div>
          <Button onClick={() => { setEditingBudget(null); setShowForm(true); }}><Plus className="h-4 w-4" aria-hidden /> Nouveau budget</Button>
        </div>

        {msg && <div role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{msg.text}</div>}

        {budgets.length === 0 ? (
          <Card className="mt-6 py-14 text-center">
            <PiggyBank className="mx-auto h-12 w-12 text-primary/60" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">Aucun budget pour le moment.</p>
          </Card>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {budgets.map((b, i) => {
              const pct = b.consumptionPct as number | null;
              const st = statusOf(pct);
              return (
                <motion.div key={b.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.4 }}>
                  <Card className="p-5">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold">{b.category?.name ?? b.name}</h2>
                      <Badge variant={st.variant}>{st.label}{pct !== null ? ` · ${pct.toFixed(0)} %` : ""}</Badge>
                    </div>
                    <Progress value={pct ?? 0} indicatorClassName={st.color} aria-label={`Consommation du budget ${b.category?.name ?? b.name}`} />
                    <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                      <div><dt className="text-muted-foreground">Limite</dt><dd className="mt-0.5 font-bold tabular">{formatEuro(b.amount)}</dd></div>
                      <div><dt className="text-muted-foreground">Consommé</dt><dd className="mt-0.5 font-bold tabular">{formatEuro(b.spent ?? 0)}</dd></div>
                      <div><dt className="text-muted-foreground">Reste</dt><dd className={`mt-0.5 font-bold tabular ${(b.remaining ?? 0) < 0 ? "text-negative" : "text-positive"}`}>{formatEuro(b.remaining ?? 0)}</dd></div>
                    </dl>
                    {/* Actions CRUD */}
                    <div className="mt-3 flex gap-1.5">
                      <Button variant="ghost" size="icon" aria-label={`Modifier le budget ${b.category?.name ?? b.name}`} onClick={() => openEdit(b)} className="h-8 w-8 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Supprimer le budget ${b.category?.name ?? b.name}`} onClick={() => setDeleteId(b.id)} className="h-8 w-8 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal création / modification budget */}
        <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) setEditingBudget(null); }}>
          <DialogContent title={editingBudget ? "Modifier le budget" : "Nouveau budget"} description="Budget global (sans catégorie) ou budgétaire par catégorie." className="max-w-xl">
            <form key={editingBudget?.id ?? "new"} onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="b-name">Nom</Label><Input id="b-name" name="name" defaultValue={editingBudget?.name ?? ""} placeholder="Budget mensuel" /></div>
              <div><Label htmlFor="b-cat">Catégorie</Label>
                <Select id="b-cat" name="categoryId" defaultValue={editingBudget?.categoryId ?? ""}>
                  <option value="">Budget global</option>
                  {categories.filter((c) => c.type === "EXPENSE").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </div>
              <div><Label htmlFor="b-amt">Limite (EUR) *</Label><Input id="b-amt" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" defaultValue={editingBudget ? String(editingBudget.amount).replace(/\.?0+$/, "") : ""} placeholder="400.00" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label htmlFor="b-start">Début *</Label><Input id="b-start" name="startDate" type="date" required defaultValue={dateInput(editingBudget, "startDate")} /></div>
                <div><Label htmlFor="b-end">Fin *</Label><Input id="b-end" name="endDate" type="date" required defaultValue={dateInput(editingBudget, "endDate")} /></div>
              </div>
              <Button type="submit" className="sm:col-span-2">{editingBudget ? "Enregistrer les modifications" : "Créer le budget"}</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirmation de suppression */}
        <ConfirmDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}
          title="Supprimer ce budget ?" description="Le budget et son suivi seront supprimés. Les transactions existantes ne sont jamais affectées."
          confirmLabel="Supprimer" onConfirm={onDelete}>
        </ConfirmDialog>
      </motion.div>
    </AppShell>
  );
}
