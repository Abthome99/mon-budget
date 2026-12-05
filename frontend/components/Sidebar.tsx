// Navigation latérale (ordinateur) / compacte (mobile) - section 8.4.
const LINKS = [
  { href: "/dashboard", label: "Tableau de bord", icon: "◧" },
  { href: "/transactions", label: "Transactions", icon: "↕" },
  { href: "/accounts", label: "Mes comptes", icon: "🏦" },
  { href: "/budgets", label: "Mes budgets", icon: "▤" },
  { href: "/savings", label: "Mon épargne", icon: "🐷" },
  { href: "/import", label: "Importations", icon: "⬆" },
  { href: "/reports", label: "Statistiques", icon: "📊" },
  { href: "/settings", label: "Paramètres", icon: "⚙" },
];

export function Sidebar() {
  return (
    <nav className="flex h-full w-16 flex-col gap-2 border-r border-slate-200 bg-white p-3 md:w-56">
      <p className="mb-2 hidden text-lg font-bold text-indigo-700 md:block">Mon Budget</p>
      {LINKS.map((l) => (
        <a key={l.href} href={l.href} title={l.label}
           className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-indigo-50 hover:text-indigo-700">
          <span className="mr-2">{l.icon}</span>
          <span className="hidden md:inline">{l.label}</span>
        </a>
      ))}
    </nav>
  );
}
