// Règles de calcul du solde (section 8) : logique pure testable unitairement.
import { TransactionType } from '@prisma/client';

export interface BalanceRow {
  type: TransactionType;
  amount: number; // strictement positif
  accountId: string;
  destinationAccountId?: string | null;
}

/**
 * RG-001 à RG-004 : solde = initial + revenus - dépenses + transferts entrants - sortants.
 * Un transfert ne crée jamais de patrimoine (RG-005).
 */
export function computeAccountBalance(
  initialBalance: number,
  rows: BalanceRow[],
  accountId: string,
): { balance: number; income: number; expense: number; transferIn: number; transferOut: number } {
  let balance = initialBalance;
  let income = 0, expense = 0, transferIn = 0, transferOut = 0;

  for (const r of rows) {
    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || amount < 0) continue; // montant invalide ignoré (montants toujours > 0)
    switch (r.type) {
      case TransactionType.INCOME:
        income += amount;
        balance += amount;
        break;
      case TransactionType.EXPENSE:
        expense += amount;
        balance -= amount;
        break;
      case TransactionType.TRANSFER:
        if (r.accountId === accountId) { transferOut += amount; balance -= amount; }
        if (r.destinationAccountId === accountId) { transferIn += amount; balance += amount; }
        break;
    }
  }

  return {
    balance: Math.round(balance * 100) / 100,
    income: round2(income),
    expense: round2(expense),
    transferIn: round2(transferIn),
    transferOut: round2(transferOut),
  };
}

function round2(v: number) { return Math.round(v * 100) / 100; }

/** Taux d'occupation budgétaire ; budget nul => non calculable (section 8). */
export function budgetConsumption(spent: number, budgetAmount: number): number | null {
  if (!budgetAmount || budgetAmount <= 0) return null;
  return Math.round((spent / budgetAmount) * 100 * 10) / 10;
}
