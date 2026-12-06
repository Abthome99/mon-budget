"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { UserPlus, ArrowRight } from "lucide-react";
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
      router.push("/dashboard"); // register ouvre désormais la session automatiquement (côté API)
    } catch (err: any) { setError(err.message ?? "Inscription impossible."); }
    finally { setLoading(false); }
  }

  const inputCls = "h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm transition-colors placeholder:text-muted-foreground/60 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/30";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div aria-hidden className="pointer-events-none absolute -bottom-32 right-1/4 h-64 w-[480px] rounded-full blur-3xl" style={{ background: "hsl(var(--primary) / 0.15)" }} />

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-md rounded-3xl border border-border/70 bg-card p-8 shadow-lift">
        <div className="mb-6 text-center">
          <span className="gradient-primary mx-auto flex h-14 w-14 items-center justify-center rounded-2xl shadow-glow">
            <UserPlus className="h-7 w-7 text-primary-foreground" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Créer votre compte</h1>
          <p className="mt-1 text-sm text-muted-foreground">Prenez le contrôle de vos finances en 2 minutes</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5" noValidate>
          {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <label htmlFor="r-first" className="sr-only">Prénom</label>
            <input id="r-first" required placeholder="Prénom" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} className={inputCls} />
            <label htmlFor="r-last" className="sr-only">Nom</label>
            <input id="r-last" required placeholder="Nom" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} className={inputCls} />
          </div>

          <label htmlFor="r-email" className="sr-only">Adresse e-mail</label>
          <input id="r-email" type="email" required placeholder="vous@exemple.fr" value={form.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />

          <label htmlFor="r-pass" className="sr-only">Mot de passe (8 caractères min., majuscule + chiffre)</label>
          <input id="r-pass" type="password" required placeholder="Mot de passe (8 car. min.)" value={form.password} onChange={(e) => set("password", e.target.value)} className={inputCls} />

          <label htmlFor="r-confirm" className="sr-only">Confirmer le mot de passe</label>
          <input id="r-confirm" type="password" required placeholder="Confirmer le mot de passe" value={form.confirm} onChange={(e) => set("confirm", e.target.value)} className={inputCls} />

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted-foreground">
            <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
            J&apos;accepte les conditions d&apos;utilisation et la politique de confidentialité (RGPD).
          </label>

          <motion.button type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} disabled={loading}
            className="gradient-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-primary-foreground shadow-lift transition-opacity hover:opacity-95 disabled:opacity-60">
            {loading ? "Création…" : <>Créer mon compte <ArrowRight className="h-4 w-4" aria-hidden /></>}
          </motion.button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Déjà un compte ?{" "}
          <a href="/login" className="font-semibold text-primary transition-colors hover:underline">Se connecter</a>
        </p>
      </motion.div>
    </main>
  );
}
