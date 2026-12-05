// Formatage des montants au format français : 1 250,50 EUR (section 8.3).
export function formatEuro(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "-";
  const abs = Math.abs(n).toFixed(2);
  const [int, frac] = abs.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, " "); // espace insécable fine
  return `${n < 0 ? "-" : ""}${grouped}\u00a0${frac}\u00a0EUR`;
}

export function formatDateFR(dateISO: string): string {
  const d = new Date(dateISO);
  if (Number.isNaN(+d)) return dateISO;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export function transactionLabel(type: TransactionType): string {
  return type === "INCOME" ? "Revenu" : type === "EXPENSE" ? "Depense" : "Transfert";
}
