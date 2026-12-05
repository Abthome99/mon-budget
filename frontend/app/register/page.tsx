"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set(k: string, v: string) { setForm((f) => ({ ...f, [k]: v })); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (form.password !== form.confirm) { setError("Les mots de passe ne correspondent pas."); return; }
    setLoading(true);
    try {
      await api.register({ firstName: form.firstName, lastName: form.lastName, email: form.email, password: form.password });
      // Inscription suivie d'une connexion pour créer la session immédiatement.
      await api.login({ email: form.email, password: form.password });
      router.push("/dashboard");
    } catch (err: any) { setError(err.message ?? "Inscription impossible."); }
    finally { setLoading(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="mb-6 text-center text-2xl font-bold text-indigo-700">Créer un compte</h1>
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Prénom" required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} className="rounded-lg border border-slate-300 p-2" />
            <input placeholder="Nom" required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} className="rounded-lg border border-slate-300 p-2" />
          </div>
          <input type="email" placeholder="Adresse e-mail" required value={form.email} onChange={(e) => set("email", e.target.value)} className="w-full rounded-lg border border-slate-300 p-2" />
          <input type="password" placeholder="Mot de passe (8 caractères min.)" required value={form.password} onChange={(e) => set("password", e.target.value)} className="w-full rounded-lg border border-slate-300 p-2" />
          <input type="password" placeholder="Confirmer le mot de passe" required value={form.confirm} onChange={(e) => set("confirm", e.target.value)} className="w-full rounded-lg border border-slate-300 p-2" />
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" required /> J&apos;accepte les conditions d&apos;utilisation
          </label>
          <button type="submit" disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {loading ? "Création..." : "Créer mon compte"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Déjà un compte ? <a href="/login" className="font-medium text-indigo-600 hover:underline">Se connecter</a>
        </p>
      </div>
    </main>
  );
}
