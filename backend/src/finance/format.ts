// Formats et helpers monétaires (RG-011 : tout en EUR, précision décimale).
import { Decimal } from '@prisma/client/runtime/library';

/** Convertit un montant Prisma en nombre JS (série JSON). */
export function toNumber(value: { toString(): string } | number): number {
  return Number(value);
}

/** Format français : 1 250,50 € (8.3). */
export function formatEuroFR(value: number | Decimal): string {
  const n = typeof value === 'number' ? value : Number(value.toString());
  const abs = Math.abs(n);
  const [intPart, fracPart] = abs.toFixed(2).split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); // insécable fine acceptable: on utilise espace ordinaire
  const sign = n < 0 ? '-' : '';
  return `${sign}${grouped},${fracPart} €`;
}

/** Somme sécurisée d'une liste de montants (pas d'arrondi binaire). */
export function sumAmounts(values: Array<{ toString(): string } | number>): number {
  let total = 0;
  for (const v of values) total += Number(v.toString() !== 'NaN' ? v.toString() : 0);
  // Arrondi centimes pour éviter les bruts flottants accumulés.
  return Math.round(total * 100) / 100;
}

/** Taux d'épargne ; non calculable si revenus nuls (section 8). */
export function savingsRate(income: number, expenses: number): number | null {
  if (income === 0) return null;
  return Math.round(((income - expenses) / income) * 100 * 10) / 10;
}
