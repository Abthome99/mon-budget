"use client";
// Parcours d'import : selection -> compte -> analyse -> preview + doublons -> confirmation atomique.
// Formats acceptes en V1 : CSV et XLSX (PDF/OFX hors perimetre).
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatEuro } from "@/lib/format";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

type UploadResult = any;

export default function ImportPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [accountId, setAccountId] = useState<string>("");
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [history, setHistory] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    api.accounts().then(setAccounts).catch(() => {});
    api.importHistory().then(setHistory).catch(() => {});
  }, []);

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!accountId) { alert("Choisissez d'abord le compte cible."); return; }
    setBusy(true); setMessage(null);
    try {
      const res = await api.uploadImport(file, accountId);
      setUpload(res);
      // Tout pré-coché SAUF les doublons exacts déjà présents.
      const def = new Set<number>();
      for (const r of res.previewRows) if (!r.duplicateOf) def.add(r.index);
      setSelected(def);
    } catch (err: any) { setMessage(err.message ?? "Echec de l'import."); }
    finally { setBusy(false); }
  }

  function toggle(i: number) {
    const s = new Set(selected);
    if (s.has(i)) s.delete(i); else s.add(i);
    setSelected(s);
  }

  // NB : ne pas nommer cette fonction "confirm" pour ne pas masquer la
  // fonction native globale window.confirm (utilisée dans cancel ci-dessous).
  async function doConfirmImport() {
    setBusy(true); setMessage(null);
    try {
      const res = await api.confirmImport(upload.batchId, Array.from(selected));
      setMessage(`Bilan : ${res.imported} importee(s), ${res.skipped} doublon(s) ignore(s), ${res.rejected} rejetee(s).`);
      setUpload(null); setSelected(new Set());
      setHistory(await api.importHistory());
    } catch (err: any) { setMessage(err.message ?? "Echec de la confirmation."); }
    finally { setBusy(false); }
  }

  async function cancel(batchId: string) {
    if (!confirm("Annuler ce lot ? Les transactions non modifiees seront supprimees.")) return;
    try { await api.cancelImport(batchId); setMessage("Lot annule."); setHistory(await api.importHistory()); }
    catch (err: any) { setMessage(err.message ?? "Annulation impossible."); }
  }

  const rows = upload?.previewRows ?? [];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Importations bancaires</h1>

        {message && <div role="status" className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-800">{message}</div>}

        {/* Etapes 1-2 : fichier + compte */}
        <Card title="Etape 1 - Selection du fichier">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>Compte cible
              <select value={accountId} onChange={(e) => setAccountId(e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                <option value="">Choisir un compte...</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <div>
              <p className="text-sm text-slate-500">Formats acceptes : CSV, XLSX (max 10 Mo). PDF/OFX hors V1.</p>
              <input type="file" accept=".csv,.xlsx,.txt" disabled={busy} onChange={onUpload} className="mt-2 w-full rounded-lg border border-slate-300 p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-indigo-700" />
            </div>
          </div>
          {busy && <p className="mt-2 text-sm text-slate-500">Analyse en cours...</p>}
        </Card>

        {/* Etapes 5-6 : prévisualisation + doublons */}
        {upload && rows.length > 0 && (
          <div className="mt-4">
            <Card title={`Etape 2 - Previsualisation (${rows.length} operations detectees)`}>
              <p className="mb-3 text-sm text-slate-500">
                Les lignes marqueees en ambre sont des doublons potentiels : elles ne seront jamais supprimees automatiquement. Cochez a importer, decochez pour ignorer.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="pb-2 pr-3">Importer</th><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Libelle</th><th className="pb-2 text-right">Montant</th><th className="pb-2 pl-3">Statut</th>
                  </tr></thead>
                  <tbody>
                    {rows.map((r: any) => (
                      <tr key={r.index} className={`border-b border-slate-100 ${r.duplicateOf ? "bg-amber-50" : ""}`}>
                        <td className="py-2 pr-3"><input type="checkbox" checked={selected.has(r.index)} onChange={() => toggle(r.index)} disabled={!!r.duplicateOf} aria-label={`Importer operation ${r.index}`} /></td>
                        <td className="pr-3">{r.date}</td>
                        <td className="max-w-[260px] truncate pr-3" title={r.label}>{r.label}</td>
                        <td className={`py-2 text-right font-semibold ${r.amount >= 0 ? "text-emerald-600" : "text-red-600"}`}>{r.amount >= 0 ? "+" : "-"}{formatEuro(Math.abs(r.amount))}</td>
                        <td className="pl-3">
                          {r.duplicateOf && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">Doublon exact (garde de l&apos;original)</span>}
                          {!r.duplicateOf && r.similarOf?.length > 0 && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">Operation similaire ±3 j</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {upload.errors?.length > 0 && (
                <p className="mt-3 text-sm text-red-600">Lignes rejetees : {upload.errors.map((e: any) => `ligne ${e.line} (${e.reason})`).join(" · ")}</p>
              )}

              {/* Etape 7 : validation */}
              <button onClick={doConfirmImport} disabled={busy || selected.size === 0} className="mt-4 rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                Importer {selected.size} operation(s) selectionnee(s)
              </button>
            </Card>
          </div>
        )}

        {/* Etape 8 + historique */}
        <div className="mt-6">
          <Card title="Historique des importations">
            {history.length === 0 ? <p className="text-sm text-slate-500">Aucun import enregistre.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="pb-2 pr-3">Fichier</th><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3">Statut</th><th className="pb-2 pr-3">Importees</th><th className="pb-2 pr-3">Doublons</th><th className="pb-2 text-right">Actions</th></tr></thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id} className="border-b border-slate-100 last:border-0">
                        <td className="max-w-[220px] truncate pr-3" title={h.filename}>{h.filename}</td>
                        <td className="pr-3 text-slate-500">{new Date(h.uploadedAt).toLocaleDateString("fr-FR")}</td>
                        <td className="pr-3"><span className={`rounded-full px-2 py-0.5 text-xs ${h.status === "CONFIRMED" ? "bg-emerald-100 text-emerald-700" : h.status === "FAILED" || h.status === "CANCELLED" ? "bg-red-100 text-red-600" : "bg-slate-100 text-slate-600"}`}>{h.status}</span></td>
                        <td className="pr-3">{h.rowCountImported}</td>
                        <td className="pr-3">{h.rowCountSkipped}</td>
                        <td className="text-right">{h.status === "CONFIRMED" && <button onClick={() => cancel(h.id)} className="rounded-lg border border-red-200 px-3 py-1 text-xs text-red-600 hover:bg-red-50">Annuler le lot</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
