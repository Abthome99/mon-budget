"use client";
// Paramètres — MÊMES appels API (me/updateProfile/deleteAccount/logout) + thème clair/sombre.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { UserCog, Palette, LogOut, ShieldAlert, Sun, Moon, Monitor } from "lucide-react";
import { api } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [askDelete, setAskDelete] = useState(false);
  const [themeChoice, setThemeChoice] = useState<string>("system");

  useEffect(() => {
    api.me().then(setUser).catch(() => {});
    setThemeChoice(localStorage.getItem("mb-theme") ?? "system");
  }, []);

  function applyTheme(t: string) {
    localStorage.setItem("mb-theme", t);
    setThemeChoice(t);
    const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  }

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      await api.updateProfile({ firstName: fd.get("firstName"), lastName: fd.get("lastName"), timezone: (fd.get("timezone") as string) });
      setMsg({ ok: true, text: "Profil mis à jour ✔" }); setUser(await api.me());
    } catch (err: any) { setMsg({ ok: false, text: err.message ?? "Mise à jour impossible." }); }
  }

  async function onLogout() { await api.logout(); router.push("/login"); }

  async function onDeleteAccount() {
    try { await api.deleteAccount(); router.push("/login"); }
    catch (err: any) { setMsg({ ok: false, text: err.message ?? "Suppression impossible." }); }
  }

  const themeOptions = [
    { value: "light", label: "Clair", icon: Sun },
    { value: "dark", label: "Sombre", icon: Moon },
    { value: "system", label: "Système", icon: Monitor },
  ];

  return (
    <AppShell>
      <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <h1 className="text-2xl font-extrabold tracking-tight">Paramètres</h1>
        <p className="mt-1 text-sm text-muted-foreground">Profil, thème, données personnelles et sécurité du compte.</p>

        {msg && <div role={msg.ok ? "status" : "alert"} className={`mt-4 rounded-xl border p-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>{msg.text}</div>}

        <div className="mx-auto mt-6 max-w-2xl space-y-5">
          {/* Profil */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><UserCog className="h-4 w-4 text-primary" aria-hidden /> Mon profil</CardTitle></CardHeader>
            <CardContent>
              {user && (
                <form onSubmit={onSave} className="grid gap-4 sm:grid-cols-2">
                  <div><Label htmlFor="p-first">Prénom</Label><Input id="p-first" name="firstName" defaultValue={user.firstName ?? ""} /></div>
                  <div><Label htmlFor="p-last">Nom</Label><Input id="p-last" name="lastName" defaultValue={user.lastName ?? ""} /></div>
                  <div className="sm:col-span-2"><Label htmlFor="p-tz">Fuseau horaire</Label>
                    <Select id="p-tz" name="timezone" defaultValue={user.timezone ?? "Europe/Paris"}>
                      <option value="Europe/Paris">Europe/Paris</option><option value="UTC">UTC</option>
                    </Select>
                  </div>
                  <Button type="submit" className="sm:col-span-2">Enregistrer</Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Thème */}
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Palette className="h-4 w-4 text-primary" aria-hidden /> Apparence</CardTitle></CardHeader>
            <CardContent>
              <div role="radiogroup" aria-label="Thème de l’interface" className="grid grid-cols-3 gap-3">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = themeChoice === opt.value;
                  return (
                    <button key={opt.value} role="radio" aria-checked={active} onClick={() => applyTheme(opt.value)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all ${active ? "border-primary bg-accent text-accent-foreground shadow-lift" : "border-border/70 hover:border-primary/40"}`}>
                      <Icon className="h-5 w-5" aria-hidden />
                      <span className="text-sm font-semibold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Préférences initiales V1 */}
          <Card>
            <CardHeader><CardTitle>Préférences par défaut (V1)</CardTitle></CardHeader>
            <CardContent>
              <ul className="grid gap-1.5 text-sm text-muted-foreground sm:grid-cols-2">
                <li>Langue : Français</li><li>Devise : EUR (€)</li>
                <li>Format date : JJ/MM/AAAA</li><li>Fuseau horaire : Europe/Paris</li>
                <li>Début de semaine : Lundi</li><li>Période budgétaire : Mensuelle</li>
              </ul>
            </CardContent>
          </Card>

          {/* Zone dangereuse */}
          <Card className="border-destructive/30">
            <CardHeader><CardTitle className="flex items-center gap-2 text-destructive"><ShieldAlert className="h-4 w-4" aria-hidden /> Sécurité du compte</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Button variant="outline" onClick={onLogout} className="w-full sm:w-auto"><LogOut className="h-4 w-4" aria-hidden /> Se déconnecter</Button>
              <Button variant="destructive" onClick={() => setAskDelete(true)} className="w-full sm:w-auto">Supprimer mon compte et mes données (RGPD)</Button>
            </CardContent>
          </Card>
        </div>

        <ConfirmDialog open={askDelete} onOpenChange={setAskDelete}
          title="Supprimer définitivement votre compte ?"
          description="Toutes vos données financières seront effacées conformément au droit à l’effacement (RGPD). Cette action est irréversible."
          confirmLabel="Supprimer mon compte" onConfirm={onDeleteAccount} />
      </motion.div>
    </AppShell>
  );
}
