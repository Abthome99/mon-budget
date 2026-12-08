"use client";
import { useEffect, useState } from "react";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  LayoutDashboard, ArrowLeftRight, Wallet, WalletCards, PiggyBank, UploadCloud, BarChart3,
  Settings, Menu, X, LogOut, User as UserIcon, ChevronDown, Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Mes comptes", icon: Wallet },
  { href: "/budgets", label: "Mes budgets", icon: PiggyBank },
  { href: "/envelopes", label: "Enveloppes", icon: WalletCards },
  { href: "/savings", label: "Mon épargne", icon: Sparkles },
  { href: "/import", label: "Importations", icon: UploadCloud },
  { href: "/reports", label: "Statistiques", icon: BarChart3 },
  { href: "/settings", label: "Paramètres", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [user, setUser] = useState<{ firstName?: string; lastName?: string; email?: string } | null>(null);

  useEffect(() => { api.me().then(setUser).catch(() => {}); }, []);
  useEffect(() => { setMobileOpen(false); setUserMenu(false); }, [pathname]);

  const initials = user ? `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() || "?" : "…";
  const fullName = user ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email : "";

  async function logout() {
    try { await api.logout(); } catch { /* déjà déconnecté */ }
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* ===== Sidebar desktop ===== */}
      <aside className="hidden w-[260px] shrink-0 flex-col border-r border-border/70 bg-card md:flex">
        <SidebarContent pathname={pathname} onLogout={logout} />
      </aside>

      {/* ===== Sidebar mobile (drawer animé) ===== */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden" onClick={() => setMobileOpen(false)} aria-hidden />
            <motion.aside initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 320, damping: 30 }}
              className="fixed inset-y-0 left-0 z-50 w-[270px] bg-card shadow-lift md:hidden" role="dialog" aria-label="Navigation mobile">
              <SidebarContent pathname={pathname} onLogout={logout} onClose={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ===== Zone principale ===== */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md md:px-6">
          <Button variant="outline" size="icon" onClick={() => setMobileOpen(true)} className="md:hidden" aria-label="Ouvrir le menu">
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-semibold md:text-base">{NAV.find((n) => pathname?.startsWith(n.href))?.label ?? "Mon Budget"}</p>
          </div>

          <ThemeToggle />

          {/* Menu utilisateur */}
          <div className="relative">
            <button onClick={() => setUserMenu((v) => !v)} aria-haspopup="menu" aria-expanded={userMenu}
              className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-accent">
              <span className="gradient-primary flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-primary-foreground shadow-glow">{initials}</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </button>
            <AnimatePresence>
              {userMenu && (
                <motion.div initial={{ opacity: 0, y: 8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={{ duration: 0.15 }} role="menu" className="absolute right-0 top-[calc(100%+6px)] z-40 w-56 rounded-2xl border border-border/70 bg-popover p-2 shadow-lift">
                  <div className="mb-2 rounded-xl bg-muted/50 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold">{fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{user?.email ?? ""}</p>
                  </div>
                  <Link href="/settings" role="menuitem" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors hover:bg-accent">
                    <UserIcon className="h-4 w-4 text-muted-foreground" /> Mon profil
                  </Link>
                  <button role="menuitem" onClick={logout} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10">
                    <LogOut className="h-4 w-4" /> Se déconnecter
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        {/* Contenu des pages avec transition + animation d'entrée */}
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <motion.div key={pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }}>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

function SidebarContent({ pathname, onLogout, onClose }: { pathname: string; onLogout: () => void; onClose?: () => void }) {
  return (
    <>
      <div className="flex h-16 items-center gap-3 px-5">
        <span className="gradient-primary flex h-9 w-9 items-center justify-center rounded-xl shadow-glow">
          <PiggyBank className="h-5 w-5 text-primary-foreground" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold tracking-tight">Mon Budget</p>
          <p className="truncate text-[11px] text-muted-foreground">Finances personnelles</p>
        </div>
        {onClose && (
          <button onClick={onClose} aria-label="Fermer le menu" className="ml-auto rounded-lg p-1.5 text-muted-foreground hover:bg-accent md:hidden">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navigation principale">
        {NAV.map((item) => {
          const active = pathname?.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
                active
                  ? "gradient-primary text-primary-foreground shadow-lift"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}>
              <item.icon className={cn("h-[18px] w-[18px]", active ? "text-primary-foreground" : "transition-transform duration-200 group-hover:scale-110")} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border/70 px-5 py-3">
        <button onClick={onLogout} className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-destructive">
          <LogOut className="h-4 w-4" /> Déconnexion
        </button>
      </div>
    </>
  );
}
