"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { PiggyBank, Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try { await api.login({ email, password }); router.push("/dashboard"); }
    catch (err: any) { setError(err.message ?? "Identifiants invalides."); }
    finally { setLoading(false); }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div aria-hidden className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[480px] -translate-x-1/2 rounded-full blur-3xl" style={{ background: "hsl(var(--primary) / 0.18)" }} />

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-md rounded-3xl border border-border/70 bg-card p-8 shadow-lift">
        <div className="mb-6 text-center">
          <span className="gradient-primary mx-auto flex h-14 w-14 items-center justify-center rounded-2xl shadow-glow">
            <PiggyBank className="h-7 w-7 text-primary-foreground" aria-hidden />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Mon Budget</h1>
          <p className="mt-1 text-sm text-muted-foreground">Connectez-vous à votre espace privé</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm font-medium text-destructive">{error}</p>}

          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <label htmlFor="email" className="sr-only">Adresse e-mail</label>
            <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.fr"
              className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-sm transition-colors placeholder:text-muted-foreground/60 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <label htmlFor="password" className="sr-only">Mot de passe</label>
            <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
              className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-sm transition-colors placeholder:text-muted-foreground/60 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-ring/30" />
          </div>

          <motion.button type="submit" whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} disabled={loading}
            className="gradient-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-primary-foreground shadow-lift transition-opacity hover:opacity-95 disabled:opacity-60">
            {loading ? "Connexion…" : <>Se connecter <ArrowRight className="h-4 w-4" aria-hidden /></>}
          </motion.button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Pas encore de compte ?{" "}
          <a href="/register" className="font-semibold text-primary transition-colors hover:underline">Créez-en un</a>
        </p>

        <div className="mt-6 flex items-center justify-center gap-1.5 rounded-xl bg-muted/50 px-3 py-2 text-[11px] font-medium text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden /> Connexion chiffrée · Argon2id · espace 100 % privé
        </div>
      </motion.div>
    </main>
  );
}
