"use client";
// Mon épargne — MÊMES appels API (savingsGoals, createSavingsGoal, addContribution).
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Plus, PiggyBank, Target, Sparkles, Heart } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";

export default function SavingsPage() {
  const [goals, setGoals] = useState<any[]>([]);
  const [showGoal, setShowGoal] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { load(); }, []);
  async function load() { try { setGoals(await api.savingsGoals()); setMsg(null); } catch { /* session */ } }

  async function onCreateGoal(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api.createSavingsGoal({ name: fd.get("name"), targetAmount: Number(String(fd.get("target")).replace(",", ".")), targetDate: (fd.get("targetDate") as string) || undefined });
      setShowGoal(false); setMsg({ ok: true, text: "Objectif créé ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Création impossible." }); }
  }

  async function onContribute(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api.addContribution(activeId!, { amount: Number(String(fd.get("amount")).replace(",", ".")), contributionDate: fd.get("date") as string });
      setActiveId(null); setMsg({ ok: true, text: "Contribution enregistrée ✔" }); load();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Contribution impossible." }); }
  }

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Mon épargne</h1>
            <p className="mt-1 text-sm text-muted-foreground">Suivi indépendant des soldes bancaires — une contribution peut refléter un transfert réel.</p>
          </div>
          <Button onClick={() => setShowGoal(true)}><Plus className="h-4 w-4" aria-hidden /> Nouvel objectif</Button>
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
              return (
                <motion.div key={g.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.4 }}>
                  <Card className="p-5">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <h2 className="truncate text-sm font-bold">{g.name}</h2>
                      {done ? <Badge variant="success"><Sparkles className="h-3 w-3" aria-hidden /> Atteint !</Badge> : g.status === "ARCHIVED" ? <Badge variant="outline">Archivé</Badge> : null}
                    </div>

                    {/* Jauge circulaire SVG (pas de lib externe) */}
                    <div className="flex items-center gap-4">
                      <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" role="img" aria-label={`Progression ${pct.toFixed(0)} %`}>
                        <circle cx="40" cy="40" r="34" fill="none" stroke="hsl(var(--muted))" strokeWidth="7" />
                        <motion.circle cx="40" cy="40" r="34" fill="none" stroke={done ? "hsl(var(--success))" : "hsl(var(--primary))"} strokeWidth="7" strokeLinecap="round"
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

                    {g.status === "ACTIVE" && (
                      <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => setActiveId(g.id)}>
                        <Heart className="h-3.5 w-3.5 text-primary" aria-hidden /> Ajouter une contribution
                      </Button>
                    )}
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal nouvel objectif */}
        <Dialog open={showGoal} onOpenChange={setShowGoal}>
          <DialogContent title="Nouvel objectif d&apos;épargne" description="L&apos;objectif est un outil de suivi : il ne crée pas d&apos;argent ni ne modifie vos soldes.">
            <form onSubmit={onCreateGoal} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="go-name">Nom *</Label><Input id="go-name" name="name" required placeholder="Vacances 2027" /></div>
              <div><Label htmlFor="go-target">Montant cible (EUR) *</Label><Input id="go-target" name="target" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" placeholder="3000.00" /></div>
              <div className="sm:col-span-2"><Label htmlFor="go-date">Date limite (facultatif)</Label><Input id="go-date" name="targetDate" type="date" /></div>
              <Button type="submit" className="sm:col-span-2">Créer l&apos;objectif</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal contribution */}
        <Dialog open={!!activeId} onOpenChange={(v) => !v && setActiveId(null)}>
          <DialogContent title="Nouvelle contribution" description="Enregistrée dans l&apos;historique de l&apos;objectif.">
            <form onSubmit={onContribute} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="co-amt">Montant (EUR) *</Label><Input id="co-amt" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" /></div>
              <div><Label htmlFor="co-date">Date *</Label><Input id="co-date" name="date" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></div>
              <Button type="submit" className="sm:col-span-2">Enregistrer</Button>
            </form>
          </DialogContent>
        </Dialog>
      </motion.div>
    </AppShell>
  );
}
