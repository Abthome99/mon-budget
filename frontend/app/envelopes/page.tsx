"use client";
// Enveloppes budgétaires Kakeibo (spec §A) — état calculé côté backend
// (dotation + report − dépenses validées − transferts sortants + entrants).
// Aucune logique financière n'est dupliquée ici : la page affiche les valeurs serveur.
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Plus, Pencil, Archive, RotateCcw, ArrowRightLeft, History, WalletCards,
  ShoppingCart, Home, Car, HeartPulse, Gamepad2, ShoppingBag, Plane, PiggyBank,
  Gift, BookOpen, UtensilsCrossed, Wrench, Wallet, CheckCircle2, AlertTriangle, AlertOctagon,
} from "lucide-react";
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

const ICONS: Record<string, any> = {
  wallet: Wallet, shoppingCart: ShoppingCart, home: Home, car: Car, heartPulse: HeartPulse,
  gamepad2: Gamepad2, shoppingBag: ShoppingBag, plane: Plane, piggyBank: PiggyBank, gift: Gift,
  bookOpen: BookOpen, utensilsCrossed: UtensilsCrossed, wrench: Wrench,
};
const ICON_NAMES = Object.keys(ICONS);
const SWATCHES = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9", "#a855f7", "#14b8a6", "#64748b"];

const PERIOD_LABEL: Record<string, string> = { MONTHLY: "Mensuel", WEEKLY: "Hebdomadaire", ANNUAL: "Annuel" };
const STATUS_META: Record<string, { label: string; variant: any }> = {
  OK: { label: "Dans les clous", variant: "success" },
  WARNING: { label: "Alerte ≥ 80 %", variant: "warning" },
  EXCEEDED: { label: "Dépassée", variant: "destructive" },
};

export default function EnvelopesPage() {
  const [envelopes, setEnvelopes] = useState<any[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [iconPick, setIconPick] = useState("wallet");
  const [colorPick, setColorPick] = useState("#6366f1");
  const [transferTarget, setTransferTarget] = useState<string | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => { load(); }, [showArchived]);

  async function load() {
    try { setEnvelopes(await api.envelopes(showArchived)); setMsg(null); }
    catch (e: any) { setMsg({ ok: false, text: e.message ?? "Chargement impossible." }); }
  }

  const totals = envelopes.reduce((acc, e) => ({
    allocated: acc.allocated + (e.allocated ?? 0),
    spent: acc.spent + (e.spentThisPeriod ?? 0),
    available: acc.available + (e.available ?? 0),
  }), { allocated: 0, spent: 0, available: 0 });

  function openEdit(e: any) { setEditing(e); setIconPick(e.icon ?? "wallet"); setColorPick(e.color ?? "#6366f1"); setShowForm(true); }
  function openCreate() { setEditing(null); setIconPick("wallet"); setColorPick("#6366f1"); setShowForm(true); }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: any = {
      name: fd.get("name"), icon: iconPick, color: colorPick, periodType: fd.get("periodType"),
      amount: String(fd.get("amount")).replace(",", "."),
      carryOver: fd.get("carryOver") === "on",
      targetDate: (fd.get("targetDate") as string) || undefined,
    };
    try {
      if (editing) await api.updateEnvelope(editing.id, body);
      else await api.createEnvelope(body);
      setShowForm(false); setEditing(null); load();
      setMsg({ ok: true, text: editing ? "Enveloppe modifiée ✔" : "Enveloppe créée ✔" });
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Opération impossible." }); }
  }

  async function onTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api.transferEnvelope({
        sourceId: fd.get("sourceId"), targetId: fd.get("targetId"),
        amount: String(fd.get("amount")).replace(",", "."),
        transferDate: fd.get("transferDate") as string,
        note: (fd.get("note") as string) || undefined,
      });
      setTransferTarget(null); load();
      setMsg({ ok: true, text: "Transfert effectué ✔" });
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Transfert impossible." }); }
  }

  async function onArchive() {
    if (!archiveId) return;
    try { await api.archiveEnvelope(archiveId); setArchiveId(null); load(); setMsg({ ok: true, text: "Enveloppe archivée (historique conservé)." }); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Archivage impossible." }); }
  }

  async function onRestore(id: string) {
    try { await api.restoreEnvelope(id); load(); setMsg({ ok: true, text: "Enveloppe restaurée ✔" }); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Restauration impossible." }); }
  }

  const dateToday = new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Enveloppes budgétaires</h1>
            <p className="mt-1 text-sm text-muted-foreground">Méthode Kakeibo : chaque enveloppe a une dotation, le non-dépensé est reporté, les soldes se réinitialisent à chaque période.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowArchived((v) => !v)}>{showArchived ? "Vue active" : "Voir archivées"}</Button>
            <Button onClick={openCreate}><Plus className="h-4 w-4" aria-hidden /> Nouvelle enveloppe</Button>
          </div>
        </div>

        {msg && <div role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{msg.text}</div>}

        {!showArchived && envelopes.length > 0 && (
          <Card className="mt-5 grid gap-4 p-5 sm:grid-cols-3">
            <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Dotations</p><p className="mt-1 text-xl font-extrabold tabular">{formatEuro(totals.allocated)}</p></div>
            <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Consommé</p><p className="mt-1 text-xl font-extrabold tabular text-negative">{formatEuro(totals.spent)}</p></div>
            <div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Disponible</p><p className={`mt-1 text-xl font-extrabold tabular ${totals.available < 0 ? "text-destructive" : "text-positive"}`}>{formatEuro(totals.available)}</p></div>
          </Card>
        )}

        {envelopes.length === 0 ? (
          <Card className="mt-6 py-14 text-center">
            <WalletCards className="mx-auto h-12 w-12 text-primary/60" aria-hidden />
            <p className="mt-3 text-sm text-muted-foreground">Aucune enveloppe {showArchived ? "archivée" : "pour le moment"}. Créez votre première enveloppe budgétaire.</p>
          </Card>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {envelopes.map((e, i) => {
              const Icon = ICONS[e.icon] ?? Wallet;
              const st = STATUS_META[e.status] ?? STATUS_META.OK;
              const pct = Math.min(100, e.consumptionPct ?? 0);
              return (
                <motion.div key={e.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.35 }}>
                  <Card className="p-5">
                    <div className="mb-3 flex items-start justify-between gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${e.color}22`, color: e.color }}>
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-bold">{e.name}</h2>
                        <p className="mt-0.5 flex flex-wrap gap-1">
                          <Badge variant="outline">{PERIOD_LABEL[e.periodType] ?? e.periodType}</Badge>
                          {e.carryOver && <Badge variant="default">Report actif</Badge>}
                        </p>
                      </div>
                      <Badge variant={st.variant}>{e.status === "OK" ? <CheckCircle2 className="h-3 w-3" aria-hidden /> : e.status === "WARNING" ? <AlertTriangle className="h-3 w-3" aria-hidden /> : <AlertOctagon className="h-3 w-3" aria-hidden />} {st.label}</Badge>
                    </div>

                    <Progress value={pct} indicatorClassName={e.status === "EXCEEDED" ? "bg-destructive" : e.status === "WARNING" ? "bg-warning" : "bg-primary"} aria-label={`Consommation de ${e.name}`} />

                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div className="flex justify-between"><dt className="text-muted-foreground">Dotation</dt><dd className="font-semibold tabular">{formatEuro(e.allocated)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Report</dt><dd className={`font-semibold tabular ${e.carryIn > 0 ? "text-positive" : ""}`}>{formatEuro(e.carryIn)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Consommé</dt><dd className="font-semibold tabular text-negative">{formatEuro(e.spentThisPeriod)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Transferts</dt><dd className="font-semibold tabular">{formatEuro((e.transferredIn ?? 0) - (e.transferredOut ?? 0))}</dd></div>
                    </dl>

                    <p className={`mt-3 rounded-lg border px-3 py-2 text-center text-sm font-bold tabular ${e.available < 0 ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-border/60 bg-muted/40"}`}>
                      Disponible : {formatEuro(e.available)}
                    </p>

                    <div className="mt-3 flex gap-1.5">
                      <Button variant="ghost" size="icon" aria-label={`Modifier ${e.name}`} onClick={() => openEdit(e)} className="h-8 w-8 text-muted-foreground hover:text-primary"><Pencil className="h-4 w-4" /></Button>
                      {!showArchived && (
                        <Button variant="ghost" size="icon" aria-label={`Transférer depuis ${e.name}`} onClick={() => setTransferTarget(e.id)} className="h-8 w-8 text-muted-foreground hover:text-primary"><ArrowRightLeft className="h-4 w-4" /></Button>
                      )}
                      <Button variant="ghost" size="icon" aria-label={`Historique de ${e.name}`} onClick={() => setHistoryId(e.id)} className="h-8 w-8 text-muted-foreground hover:text-primary"><History className="h-4 w-4" /></Button>
                      {showArchived ? (
                        <Button variant="ghost" size="icon" aria-label={`Restaurer ${e.name}`} onClick={() => onRestore(e.id)} className="ml-auto h-8 w-8 text-muted-foreground hover:text-success"><RotateCcw className="h-4 w-4" /></Button>
                      ) : (
                        <Button variant="ghost" size="icon" aria-label={`Archiver ${e.name}`} onClick={() => setArchiveId(e.id)} className="ml-auto h-8 w-8 text-muted-foreground hover:text-warning"><Archive className="h-4 w-4" /></Button>
                      )}
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Modal création / modification enveloppe */}
        <Dialog open={showForm} onOpenChange={(v) => { setShowForm(v); if (!v) setEditing(null); }}>
          <DialogContent title={editing ? "Modifier l'enveloppe" : "Nouvelle enveloppe"} description="Dotation par période, report du non-dépensé et réinitialisation automatique." className="max-w-xl">
            <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label htmlFor="en-name">Nom *</Label><Input id="en-name" name="name" required defaultValue={editing?.name ?? ""} placeholder="Ex. Alimentation, Transport, Loisirs…" /></div>

              <div className="sm:col-span-2"><Label>Icône</Label>
                <div className="mt-1 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Choix de l'icône">
                  {ICON_NAMES.map((name) => {
                    const Ico = ICONS[name];
                    return (
                      <button key={name} type="button" role="radio" aria-checked={iconPick === name} onClick={() => setIconPick(name)}
                        className={`rounded-lg border p-2 transition-colors ${iconPick === name ? "border-primary bg-accent text-accent-foreground" : "border-border/60 hover:border-primary/40"}`}>
                        <Ico className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2"><Label>Couleur</Label>
                <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label="Choix de la couleur">
                  {SWATCHES.map((c) => (
                    <button key={c} type="button" role="radio" aria-checked={colorPick === c} onClick={() => setColorPick(c)}
                      className={`h-8 w-8 rounded-lg border-2 transition-transform hover:scale-110 ${colorPick === c ? "border-foreground" : "border-transparent"}`} style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>

              <div><Label htmlFor="en-period">Période *</Label>
                <Select id="en-period" name="periodType" required defaultValue={editing?.periodType ?? "MONTHLY"}>
                  <option value="MONTHLY">Mensuelle</option><option value="WEEKLY">Hebdomadaire</option><option value="ANNUAL">Annuelle</option>
                </Select>
              </div>
              <div><Label htmlFor="en-amount">Dotation / période (EUR) *</Label><Input id="en-amount" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" defaultValue={editing ? String(editing.amount).replace(/\.?0+$/, "") : ""} placeholder="400.00" /></div>
              <div className="sm:col-span-2"><Label htmlFor="en-carry">Report du non-dépensé</Label>
                <label className="mt-1 flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" name="carryOver" defaultChecked={editing ? editing.carryOver : true} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
                  Reporter le montant non dépensé de la période précédente dans la suivante (méthode Kakeibo)
                </label>
              </div>
              <div><Label htmlFor="en-target">Date limite (facultatif)</Label><Input id="en-target" name="targetDate" type="date" defaultValue={editing?.targetDate ?? ""} /></div>
              <Button type="submit" className="sm:col-span-2">{editing ? "Enregistrer les modifications" : "Créer l'enveloppe"}</Button>
            </form>
          </DialogContent>
        </Dialog>

        {/* Modal transfert entre enveloppes */}
        <Dialog open={!!transferTarget} onOpenChange={(v) => !v && setTransferTarget(null)}>
          <DialogContent title="Transfert entre enveloppes" description="Le montant est débité de la source et crédité à la destination (contrôle de disponibilité côté serveur)." className="max-w-xl">
            <form onSubmit={onTransfer} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="tr-source">Enveloppe source *</Label>
                <Select id="tr-source" name="sourceId" required defaultValue={transferTarget ?? ""}>
                  {envelopes.filter((e) => e.id !== transferTarget).map((e) => (
                    <option key={e.id} value={e.id}>{e.name} — dispo. {formatEuro(e.available)}</option>
                  ))}
                </Select>
              </div>
              <div><Label htmlFor="tr-target">Enveloppe destination *</Label>
                <Select id="tr-target" name="targetId" required defaultValue="">
                  {envelopes.filter((e) => e.id !== transferTarget).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                </Select>
              </div>
              <div><Label htmlFor="tr-amount">Montant (EUR) *</Label><Input id="tr-amount" name="amount" required inputMode="decimal" pattern="^[0-9]+([.,][0-9]{1,2})?$" placeholder="50.00" /></div>
              <div><Label htmlFor="tr-date">Date *</Label><Input id="tr-date" name="transferDate" type="date" required defaultValue={dateToday} /></div>
              <div className="sm:col-span-2"><Label htmlFor="tr-note">Note (facultatif)</Label><Input id="tr-note" name="note" placeholder="Ex. Ajustement en fin de mois" /></div>
              <Button type="submit" className="sm:col-span-2">Transférer</Button>
            </form>
          </DialogContent>
        </Dialog>

        {historyId && <EnvelopeHistory id={historyId} onClose={() => setHistoryId(null)} />}

        <ConfirmDialog open={!!archiveId} onOpenChange={(v) => !v && setArchiveId(null)}
          title="Archiver cette enveloppe ?" description="L'enveloppe disparaît de la vue active mais toutes ses données (dépenses, historique) sont conservées et restaurables."
          confirmLabel="Archiver" destructive={false} onConfirm={onArchive}>
        </ConfirmDialog>
      </motion.div>
    </AppShell>
  );
}

/** Panneau d'historique : dépenses affectées à l'enveloppe + transferts (§A). */
function EnvelopeHistory({ id, onClose }: { id: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.envelopeMovements(id)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent title="Historique des mouvements" description="Dépenses affectées à cette enveloppe et transferts reçus/envoyés." className="max-w-2xl">
        {loading ? <p className="mt-4 text-sm text-muted-foreground">Chargement…</p> : (
          <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            {(data?.transactions?.length ?? 0) > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Dépenses affectées ({data.transactions.length})</h3>
                <ul className="space-y-1.5">
                  {data.transactions.map((t: any) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm">
                      <span className="min-w-0"><span className="block truncate font-medium">{t.description ?? "—"}</span><span className="text-xs text-muted-foreground">{t.date}{t.accountName ? ` · ${t.accountName}` : ""}{t.status !== "VALIDATED" ? " · à vérifier" : ""}</span></span>
                      <span className={`shrink-0 font-bold tabular ${t.type === "EXPENSE" ? "text-negative" : t.type === "INCOME" ? "text-positive" : ""}`}>{t.type === "EXPENSE" ? "−" : "+"}{formatEuro(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(data?.transfers?.length ?? 0) > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Transferts ({data.transfers.length})</h3>
                <ul className="space-y-1.5">
                  {data.transfers.map((t: any) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 px-3 py-2 text-sm">
                      <span><Badge variant={t.direction === "IN" ? "success" : "warning"}>{t.direction === "IN" ? "Entrant" : "Sortant"}</Badge> <span className="text-xs text-muted-foreground">{t.date}{t.note ? ` · ${t.note}` : ""}</span></span>
                      <span className={`shrink-0 font-bold tabular ${t.direction === "IN" ? "text-positive" : "text-negative"}`}>{t.direction === "IN" ? "+" : "−"}{formatEuro(t.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(data?.transactions?.length ?? 0) === 0 && (data?.transfers?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">Aucun mouvement enregistré pour cette enveloppe.</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
