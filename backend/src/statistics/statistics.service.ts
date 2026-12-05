// Service statistiques (4.9 / 6.8) : agrégats temps réel côté backend uniquement.
// RG-005 : les transferts sont exclus des revenus/dépenses globaux.
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { savingsRate } from '../finance/format';

export interface PeriodFilter { startDate?: string; endDate?: string; accountId?: string }

@Injectable()
export class StatisticsService {
  constructor(private readonly prisma: PrismaService) {}

  private whereFor(userId: string, f: PeriodFilter) {
    const where: any = { userId, status: 'VALIDATED' };
    if (f.startDate || f.endDate) {
      where.transactionDate = {};
      if (f.startDate) where.transactionDate.gte = new Date(f.startDate);
      if (f.endDate) where.transactionDate.lte = new Date(f.endDate);
    }
    if (f.accountId) where.OR = [{ accountId: f.accountId }, { destinationAccountId: f.accountId }];
    return where;
  }

  async overview(userId: string, f: PeriodFilter) {
    const [incomeAgg, expenseAgg, accounts] = await Promise.all([
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { ...this.whereFor(userId, f), type: 'INCOME' } }),
      this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { ...this.whereFor(userId, f), type: 'EXPENSE' } }),
      this.prisma.account.findMany({ where: { userId, archivedAt: null } }),
    ]);

    const income = Number(incomeAgg._sum.amount ?? 0);
    const expenses = Number(expenseAgg._sum.amount ?? 0);

    // Solde total : initial + tous mouvements validés (transferts nets à zéro au patrimoine).
    let totalBalance = accounts.reduce((s, a) => s + Number(a.initialBalance), 0);
    const allTx = await this.prisma.transaction.findMany({
      where: { userId, status: 'VALIDATED' },
      select: { type: true, amount: true, accountId: true, destinationAccountId: true },
    });
    for (const t of allTx) {
      const amt = Number(t.amount);
      if (t.type === 'INCOME') totalBalance += amt;
      else if (t.type === 'EXPENSE') totalBalance -= amt;
      else { totalBalance -= amt; totalBalance += amt; } // transfert : net nul sur le patrimoine
    }

    return {
      income: round2(income),
      expenses: round2(expenses),
      resteAVivre: round2(income - expenses),
      totalBalance: round2(totalBalance),
      savingsRatePct: savingsRate(income, expenses), // null si revenus nuls (section 8)
    };
  }

  async byCategory(userId: string, f: PeriodFilter, type: 'INCOME' | 'EXPENSE') {
    const rows = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      _sum: { amount: true },
      where: { ...this.whereFor(userId, f), type },
    });
    const cats = await this.prisma.category.findMany({ where: { userId } });
    const catMap = new Map(cats.map((c) => [c.id, c]));
    return rows
      .map((r) => ({ categoryId: r.categoryId, categoryName: r.categoryId ? catMap.get(r.categoryId)?.name ?? 'Sans catégorie' : 'Sans catégorie', total: round2(Number(r._sum.amount ?? 0)) }))
      .sort((a, b) => b.total - a.total);
  }

  async evolution(userId: string, months = 12) {
    // Évolution mensuelle (base : date de transaction, TZ Europe/Paris pour les périodes).
    const out: { month: string; income: number; expenses: number }[] = [];
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const start = d.toISOString().slice(0, 7);
      const endD = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      const end = endD.toISOString().slice(0, 10);
      const [inc, exp] = await Promise.all([
        this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { userId, status: 'VALIDATED', type: 'INCOME', transactionDate: { gte: new Date(`${start}-01`), lte: endD } } }),
        this.prisma.transaction.aggregate({ _sum: { amount: true }, where: { userId, status: 'VALIDATED', type: 'EXPENSE', transactionDate: { gte: new Date(`${start}-01`), lte: endD } } }),
      ]);
      out.push({ month: start, income: round2(Number(inc._sum.amount ?? 0)), expenses: round2(Number(exp._sum.amount ?? 0)) });
    }
    return out;
  }
}

function round2(v: number) { return Math.round(v * 100) / 100; }
