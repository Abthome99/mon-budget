"use client";
// Mon épargne — CRUD complet (objectifs : créer/modifier/archiver ; contributions : ajouter/supprimer).
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Plus, Target, Sparkles, Heart, Pencil, Archive, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export default function SavingsPage() {
  const [goals, setGoals] = useState<any[]>([]);
  const [showGoal, setShowGoal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<any | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);        // modal contribution
  const [deleteContribution, setDeleteContribution] = useState<{ goalId: string; cid: string } | null>(null);
  const [archiveGoalId, setArchiveGoalId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);   // historique des contributions
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { load(); }, []);
  async function load() { try { setGoals(await api.savingsGoals()); setMsg(null); } catch { /* session */ } }

  async function onSubmitGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: any = { name: fd.get("name"), targetAmount: Number(String(fd.get("target")).replace(",", ".")), targetDate: (fd.get("targetDate") as string) || null };
    try {
      if (editingGoal) await api.updateSavingsGoal(editingGoal.id, body);
      else await api.createSavingsGoal(body);
      setShowGoal(false); setEditingGoal(null); setMsg({ ok: true, text: editingGoal ? "Objectif modifié ✔" : "Objectif créé ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Opération impossible." }); }
  }

  async function onContribute(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api.addContribution(activeId!, { amount: Number(String(fd.get("amount")).replace(",", ".")), contributionDate: fd.get("date") as string });
      setActiveId(null); setMsg({ ok: true, text: "Contribution enregistrée ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Contribution impossible." }); }
  }

  async function onDeleteContribution() {
    if (!deleteContribution) return;
    try { await api.deleteContribution(deleteContribution.goalId, deleteContribution.cid); setDeleteContribution(null); setMsg({ ok: true, text: "Contribution supprimée ✔" }); load(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Suppression impossible." }); }
  }

  async function onArchiveGoal() {
    if (!archiveGoalId) return;
    try { await api.archiveSavingsGoal(archiveGoalId); setArchiveGoalId(null); setMsg({ ok: true, text: "Objectif archivé (historique conservé)." }); load(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Archivage impossible." }); }
  }

  const goalById = (id: string | null) => goals.find((g) => g.id === id);
  const dateInput = editingGoal?.targetDate ? new Date(editingGoal.targetDate).toISOString().slice(0, 10) : "";

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Mon épargne</h1>
            <p className="mt-1 text-sm text-muted-foreground">Suivi indépendant des soldes bancaires — objectifs modifiables, contributions supprimables.</p>
          </div>
          <Button onClick={() => { setEditingGoal(null); setShowGoal(true); }}><Plus className="h-4 w-4" aria-hidden /> Nouvel objectif</Button>
        </div>

        {msg && <div role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{msg.text}</div>}

        {goals.length === 0 ? (
          <Card className="mt-6 py-14 text-center">
            <Target className="mx-auto h-12 w-12 text-primary/60" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">Aucun objectif d&apos;épargne pour le moment.</p>
          </Card>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {goals.map((g, i) => {
              const pct = Math.min(100, g.progressPct ?? 0);
              const done = g.status === "COMPLETED";
              const archived = g.status === "ARCHIVED";
              const contributions: any[] = g.contributions ?? [];
              const expanded = expandedId === g.id;
              return (
                <motion.div key={g.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.4 }}>
                  <Card className={`p-5 ${archived ? "opacity-70" : ""}`}>
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold">{g.name}</h2>
                      <span className="flex shrink-0 items-center gap-1">
                        {done && <Badge variant="success"><Sparkles className="h-3 w-3" aria-hidden /> Atteint !</Badge>}
                        {archived && <Badge variant="outline">Archivé</Badge>}
                      </span>
                    </div>

                    {/* Jauge circulaire SVG */}
                    <div className="flex items-center gap-4">
                      <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" role="img" aria-label={`Progression ${pct.toFixed(0)} %`}>
                        <circle cx="40" cy="40" r="34" fill="none" stroke="hsl(var(--muted))" strokeWidth="7" />
                        <motion.circle cx="40" cy="40" r="34" fill="none" stroke={done ? "hsl(var(--success))" : archived ? "hsl(var(--muted-foreground))" : "hsl(var(--primary))"} strokeWidth="7" strokeLinecap="round"
                          initial={{ pathLength: 0 }} animate={{ pathLength: pct / 100 }} transition={{ duration: 1, delay: 0.2 + i * 0.07 }} />
                        <text x="40" y="45" textAnchor="middle" transform="rotate(90 40 40)" fontSize="15" fontWeight="800" fill="hsl(var(--foreground))">{pct.toFixed(0)}%</text>
                      </svg>
                      <div className="min-w-0 flex-1">
                        <dl className="space-y-1 text-xs">
                          <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Cible</dt><dd className="font-bold tabular">{formatEuro(g.targetAmount)}</dd></div>
                          <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Économisé</dt><dd className="font-bold tabular text-positive">{formatEuro(g.saved ?? 0)}</dd></div>
                          {!done && <div className="flex justify-between gap-2"><dt className="text-muted-foreground">Reste</dt><dd className="font-semibold tabular">{formatEuro(Math.max(0, Number(g.targetAmount) - Number(g.saved ?? 0)))}</dd></div>}
                        </dl>
                      </div>
                    </div>

                    {/* Actions CRUD objectif */}
                    <div className="mt-4 flex gap-1.5">
                      {!archived && (
                        <Button variant="ghost" size="icon" aria-label={`Ajouter une contribution à ${g.name}`} onClick={() => setActiveId(g.id)} className="h-8 w-8 text-muted-foreground hover:text-primary"><Heart className="h-4 w-4" /></Button>
                      )}
                      <Button variant="ghost" size="icon" aria-label={`Modifier l'objectif ${g.name}`} onClick={() => { setEditingGoal(g); setShowGoal(true); }} className="h-8 w-8 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Historique des contributions de ${g.name} (${contributions.length})`} onClick={() => setExpandedId(expanded ? null : g.id)} className="h-8 w-8 text-muted-foreground hover:text-primary">
                        {contributions.length > 0 ? <Sparkles className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                      </Button>
                      {!archived && (
                        <Button variant="ghost" size="icon" aria-label={`Archiver l'objectif ${g.name}`} onClick={() => setArchiveGoalId(g.id)} className="ml-auto h-8 w-8 text-muted-foreground hover:text-warning"><Archive className="h-4 w-4" /></Button>
                      )}
                    </div>

                    {/* Historique des contributions (dépliant) */}
                    {expanded && (
                      <div className="mt-3 space-y-1.5 rounded-xl border border-border/60 bg-muted/30 p-2.5">
                        {contributions.length === 0 && <p className="text-xs text-muted-foreground">Aucune contribution enregistrée.</p>}
                        {contributions.map((c) => (
                          <div key={c.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-muted-foreground">{new Date(c.contributionDate).toLocaleDateString("fr-FR")}</span>
                            <span className="font-bold tabular text-positive">+{formatEuro(c.amount)}</span>
                            <button onClick={() => setDeleteContribution({ goalId: g.id, cid: c.id })} aria-label={`Supprimer la contribution du ${new Date(c.contributionDate).toLocaleDateString("fr-FR")}`}
                              className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal création / modification objectif */}
        <Dialog open={showGoal} onOpenChange={(v) => { setShowGoal(v); if (!v) setEditingGoal(null); }}>
          <DialogContent title={editingGoal ? "Modifier l&apos;objectif" : "Nouvel objectif d&apos;épargne"} description="L&apos;objectif est un outil de suivi : il ne crée pas d&apos;argent ni ne modifie vos soldes." className="max-w-xl">
            <form key={editingGoal?.id ?? "new"} onSubmit={onSubmitGoal} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="go-name">Nom *</Label><Input id="go-name" name="name" required defaultValue={editingGoal?.name ?? ""} placeholder="Vacances 2027" /></div>
              <div><Label htmlFor="go-target">Montant cible (EUR) *</Label><Input id="go-target" name="target" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" defaultValue={editingGoal ? String(editingGoal.targetAmount).replace(/\.?0+$/, "") : ""} placeholder="3000.00" /></div>
              <div className="sm:col-span-2"><Label htmlFor="go-date">Date limite (facultatif)</Label><Input id="go-date" name="targetDate" type="date" defaultValue={dateInput} /></div>
              <Button type="submit" className="sm:col-span-2">{editingGoal ? "Enregistrer les modifications" : "Créer l&apos;objectif"}</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal contribution */}
        <Dialog open={!!activeId} onOpenChange={(v) => !v && setActiveId(null)}>
          <DialogContent title="Nouvelle contribution" description="Enregistrée dans l&apos;historique de l&apos;objectif." className="max-w-xl">
            <form onSubmit={onContribute} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="co-amt">Montant (EUR) *</Label><Input id="co-amt" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" /></div>
              <div><Label htmlFor="co-date">Date *</Label><Input id="co-date" name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></div>
              <Button type="submit" className="sm:col-span-2">Enregistrer</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Confirmation suppression contribution */}
        <ConfirmDialog open={!!deleteContribution} onOpenChange={(v) => !v && setDeleteContribution(null)}
          title="Supprimer cette contribution ?" description="La progression de l&apos;objectif sera recalculée. Cette action est irréversible."
          confirmLabel="Supprimer" onConfirm={onDeleteContribution}>
        </ConfirmDialog>

        {/* Confirmation archivage objectif */}
        <ConfirmDialog open={!!archiveGoalId} onOpenChange={(v) => !v && setArchiveGoalId(null)}
          title="Archiver cet objectif ?" description="L&apos;objectif est retiré des actions mais l&apos;historique de ses contributions est conservé."
          confirmLabel="Archiver" destructive={false} onConfirm={onArchiveGoal}>
        </ConfirmDialog>
      </motion.div>
    </AppShell>
  );
}
