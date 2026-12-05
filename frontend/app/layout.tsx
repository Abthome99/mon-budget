import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Mon Budget", description: "Application web de gestion de budget personnel" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
