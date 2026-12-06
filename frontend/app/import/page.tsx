"use client";
// Importations — MÊME flux qu'avant : uploadImport -> preview (doublons signalés) -> confirmImport(imported/skipped/rejected) -> historique + annulation.
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { UploadCloud, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, History, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { AppShell } from "@/components/AppShell";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type PreviewRow = { index: number; date: string; label: string; amount: number; externalReference?: string | null; duplicateOf?: string; similarOf?: string[] };

const STEPS = ["Sélection", "Prévisualisation", "Confirmation"];

export default function ImportPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountId, setAccountId] = useState<string>("");
  const [upload, setUpload] = useState<any>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { api.accounts().then(setAccounts).catch(() => {}); loadHistory(); }, []);
  async function loadHistory() { try { setHistory(await api.importHistory()); } catch { /* session */ } }

  // Étape courante : 0 = sélection fichier, 1 = prévisualisation, 2 = confirmé.
  const step: 0 | 1 | 2 = upload ? (upload.confirmed ? 2 : 1) : 0;

  async function onFile(file: File) {
    if (!accountId) { setMsg({ ok: false, text: "Choisissez d’abord le compte cible." }); return; }
    setBusy(true); setMsg(null);
    try {
      const res = await api.uploadImport(file, accountId);
      setUpload(res);
      const def = new Set<number>();
      for (const r of res.previewRows as PreviewRow[]) if (!r.duplicateOf) def.add(r.index);
      setSelected(def);
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Échec de l’analyse du fichier." }); }
    finally { setBusy(false); }
  }

  function toggle(i: number) { const s = new Set(selected); s.has(i) ? s.delete(i) : s.add(i); setSelected(s); }

  async function confirm() {
    if (!upload || selected.size === 0) return;
    setBusy(true); setMsg(null);
    try {
      const res = await api.confirmImport(upload.batchId, Array.from(selected));
      setUpload({ ...upload, confirmed: true });
      setMsg({ ok: true, text: `Bilan : ${res.imported} importée(s), ${res.skipped} doublon(s) ignoré(s), ${res.rejected} rejetée(s).` });
      setSelected(new Set());
      loadHistory();
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Échec de la confirmation." }); }
    finally { setBusy(false); }
  }

  async function cancelBatch(batchId: string) {
    try { await api.cancelImport(batchId); setMsg({ ok: true, text: "Lot annulé ✔" }); loadHistory(); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Annulation impossible." }); }
  }

  const rows: PreviewRow[] = upload?.previewRows ?? [];

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 className="text-2xl font-extrabold tracking-tight">Importations bancaires</h1>
        <p className="mt-1 text-sm text-muted-foreground">CSV et XLSX (max 10 Mo). Les doublons sont signalés mais jamais supprimés automatiquement.</p>

        {/* Fil d'étapes */}
        <div className="mt-5 flex items-center gap-2" aria-label="Étapes de l’importation">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${i <= step ? "gradient-primary text-primary-foreground shadow-glow" : "bg-muted text-muted-foreground"}`}>{i + 1}</span>
              <span className={`text-sm font-medium ${i <= step ? "text-foreground" : "text-muted-foreground"}`}>{s}</span>
              {i < STEPS.length - 1 && <div className={`h-px w-8 ${i < step ? "bg-primary" : "bg-border"} hidden sm:block`} />}
            </div>
          ))}
        </div>

        {msg && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role={msg.ok ? "status" : "alert"}
            className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
            {msg.text}
          </motion.div>
        )}

        {/* Étape 1 — upload */}
        <Card className="mt-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="imp-account">Compte cible *</Label>
              <Select id="imp-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Choisir un compte…</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
            </div>
          </div>

          {/* Zone drag & drop stylisée */}
          <label htmlFor="imp-file" className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border/80 bg-muted/40 px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-accent/30">
            <FileSpreadsheet className="h-10 w-10 text-primary/70" aria-hidden />
            <p className="text-sm font-semibold">Glissez votre relevé ici ou cliquez pour parcourir</p>
            <p className="text-xs text-muted-foreground">Formats acceptés : .csv, .xlsx, .txt — PDF/OFX hors V1</p>
          </label>
          <input ref={fileRef} id="imp-file" type="file" accept=".csv,.xlsx,.txt" className="sr-only" disabled={busy}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />

          {/* Erreurs de lignes détectées */}
          {upload?.errors?.length > 0 && (
            <div className="mt-4 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning" role="alert">
              Lignes rejetées : {upload.errors.map((er: any) => `ligne ${er.line} (${er.reason})`).join(" · ")}
            </div>
          )}
        </Card>

        {/* Étape 2 — prévisualisation + doublons */}
        <AnimatePresence>
          {rows.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5">
              <Card>
                <CardHeader><CardTitle>{rows.length} opérations détectées</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Importer</TableHead><TableHead>Date</TableHead><TableHead>Libellé</TableHead>
                      <TableHead className="text-right">Montant</TableHead><TableHead>Statut</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {rows.map((r) => (
                        <motion.tr key={r.index} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, delay: Math.min(r.index * 0.03, 0.6) }}
                          className={`border-b border-border/50 last:border-0 ${r.duplicateOf ? "bg-warning/10" : "hover:bg-accent/40"} transition-colors`}>
                          <TableCell>
                            <input type="checkbox" checked={selected.has(r.index)} onChange={() => toggle(r.index)} disabled={!!r.duplicateOf} aria-label={`Importer l’opération ${r.index}`} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">{r.date}</TableCell>
                          <TableCell className="max-w-[260px] truncate font-medium" title={r.label}>{r.label}</TableCell>
                          <TableCell className={`text-right font-bold tabular ${r.amount >= 0 ? "text-positive" : "text-negative"}`}>{r.amount >= 0 ? "+" : "−"}{formatEuro(Math.abs(r.amount))}</TableCell>
                          <TableCell>
                            {r.duplicateOf && <Badge variant="warning"><AlertTriangle className="h-3 w-3" aria-hidden /> Doublon exact — non réimporté</Badge>}
                            {!r.duplicateOf && (r.similarOf?.length ?? 0) > 0 && <Badge variant="outline">Opération similaire ±3 j</Badge>}
                            {!r.duplicateOf && (!r.similarOf || r.similarOf.length === 0) && <Badge variant="success"><CheckCircle2 className="h-3 w-3" aria-hidden /> Prête à importer</Badge>}
                          </TableCell>
                        </motion.tr>
                      ))}
                    </TableBody>
                  </Table>

                  {upload && !upload.confirmed && (
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <p className="text-sm text-muted-foreground">{selected.size} opération(s) sélectionnée(s)</p>
                      <Button onClick={confirm} disabled={busy || selected.size === 0}>
                        {busy ? "Import en cours…" : `Importer ${selected.size} opération(s)`}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Historique des lots */}
        <Card className="mt-5">
          <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-4 w-4 text-primary" aria-hidden /> Historique des importations</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            {history.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Aucun import enregistré.</p> : (
              <Table>
                <TableHeader><TableRow><TableHead>Fichier</TableHead><TableHead>Date</TableHead><TableHead>Statut</TableHead><TableHead className="text-right">Importées</TableHead><TableHead className="text-right">Doublons</TableHead><TableHead /></TableRow></TableHeader>
                <TableBody>
                  {history.map((h) => (
                    <motion.tr key={h.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b border-border/50 last:border-0">
                      <TableCell className="max-w-[220px] truncate font-medium" title={h.filename}>{h.filename}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{new Date(h.uploadedAt).toLocaleDateString("fr-FR")}</TableCell>
                      <TableCell><Badge variant={h.status === "CONFIRMED" ? "success" : h.status === "FAILED" || h.status === "CANCELLED" ? "destructive" : "outline"}>{h.status}</Badge></TableCell>
                      <TableCell className="text-right tabular">{h.rowCountImported}</TableCell>
                      <TableCell className="text-right tabular">{h.rowCountSkipped}</TableCell>
                      <TableCell className="text-right">
                        {h.status === "CONFIRMED" && (
                          <Button variant="ghost" size="sm" onClick={() => cancelBatch(h.id)} className="gap-1 text-muted-foreground hover:text-destructive"><RotateCcw className="h-3.5 w-3.5" aria-hidden /> Annuler</Button>
                        )}
                      </TableCell>
                    </motion.tr>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </AppShell>
  );
}
