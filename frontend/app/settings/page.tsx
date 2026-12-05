"use client";
// Parametres : profil, preferences (langue fr, EUR, JJ/MM/AAAA, Europe/Paris), export RGPD, suppression du compte.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Card } from "@/components/Card";
import { Sidebar } from "@/components/Sidebar";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => { api.me().then(setUser).catch(() => {}); }, []);

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await api.updateProfile({ firstName: fd.get("firstName"), lastName: fd.get("lastName"), timezone: (fd.get("timezone") as string) });
    setMessage("Profil mis a jour."); setUser(await api.me());
  }

  async function onLogout() {
    await api.logout();
    router.push("/login");
  }

  async function onDeleteAccount() {
    if (!confirm("Supprimer definitivement votre compte et toutes vos donnees ? Cette action est irreversible.")) return;
    await api.deleteAccount();
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="mx-auto max-w-2xl p-4 md:p-8">
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Parametres</h1>
        {message && <div role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{message}</div>}

        <Card title="Mon profil">
          {user && (
            <form onSubmit={onSave} className="grid gap-3 sm:grid-cols-2">
              <label>Prenom<input name="firstName" defaultValue={user.firstName} className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Nom<input name="lastName" defaultValue={user.lastName} className="mt-1 w-full rounded-lg border border-slate-300 p-2" /></label>
              <label>Fuseau horaire
                <select name="timezone" defaultValue={user.timezone ?? "Europe/Paris"} className="mt-1 w-full rounded-lg border border-slate-300 p-2">
                  <option value="Europe/Paris">Europe/Paris</option><option value="UTC">UTC</option>
                </select>
              </label>
              <button type="submit" className="self-end rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700">Enregistrer</button>
            </form>
          )}
        </Card>

        <div className="mt-6">
          <Card title="Preferences initiales (valeurs par defaut V1)">
            <ul className="grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
              <li>Langue : Francais</li><li>Devise : EUR</li><li>Symbole monetaire : EUR</li>
              <li>Format date : JJ/MM/AAAA</li><li>Fuseau horaire : Europe/Paris</li><li>Debut de semaine : Lundi</li>
            </ul>
          </Card>
        </div>

        <div className="mt-6 space-y-3">
          <button onClick={onLogout} className="w-full rounded-lg border border-slate-300 bg-white py-2 font-semibold text-slate-700 hover:bg-slate-100">Se deconnecter</button>
          {/* Portabilité RGPD : export des donnees personnelles via GET /api/users/me/export (backend) */}
          <button onClick={onDeleteAccount} className="w-full rounded-lg border border-red-300 bg-white py-2 font-semibold text-red-600 hover:bg-red-50">
            Supprimer mon compte (RGPD)
          </button>
        </div>
      </main>
    </div>
  );
}
