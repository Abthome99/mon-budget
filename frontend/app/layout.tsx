import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Mon Budget — Finances personnelles",
  description: "Application web de gestion de budget personnel : comptes, transactions, budgets, épargne et statistiques.",
};

// Applique le thème sauvegardé AVANT l'hydratation pour éviter tout flash clair/sombre.
const themeScript = `try{var t=localStorage.getItem('mb-theme');if(t==='dark'||(t==null&&matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
