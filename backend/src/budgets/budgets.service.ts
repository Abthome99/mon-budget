// Service budgets (4.6 / 6.5) : consommation calculée sur les dépenses validées de la période,
// transferts exclus (RG-005/RG-006), remboursements signalés séparément (7.6).
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionsService } from '../transactions/transactions.service';
import { budgetConsumption } from '../finance/balance.rules';

export interface BudgetInput {
  name?: string;
  categoryId?: string | null;
  amount: number; // > 0 (évite la division par zéro)
  startDate: string;
  endDate: string;
}

@Injectable()
export class BudgetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: TransactionsService,
  ) {}

  async list(userId: string) {
    const budgets = await this.prisma.budget.findMany({ where: { userId }, include: { category: true } });
    return Promise.all(budgets.map((b) => this.withProgress(userId, b)));
  }

  async create(userId: string, dto: BudgetInput) {
    if (!(dto.amount > 0)) throw new BadRequestException('Le montant du budget doit être positif.');
    if (new Date(dto.startDate) > new Date(dto.endDate)) throw new BadRequestException('Dates de période invalides.');
    const created = await this.prisma.budget.create({
      data: {
        userId,
        categoryId: dto.categoryId ?? null,
        name: dto.name ?? 'Budget mensuel',
        amount: dto.amount,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
      },
    });
    // Section 3.7 « Recevoir des alertes » : un budget créé sur une période déjà entamée
    // doit déclencher immédiatement l'évaluation des seuils (80 % / 100 %).
    this.alerts.evaluateBudgetAlerts(userId, new Date().toISOString()).catch(() => undefined);
    return created;
  }

  async update(userId: string, id: string, dto: Partial<BudgetInput>) {
    const existing = await this.prisma.budget.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Budget introuvable ou accès refusé.');
    const updated = await this.prisma.budget.update({ where: { id }, data: dto as any });
    this.alerts.evaluateBudgetAlerts(userId, new Date().toISOString()).catch(() => undefined);
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.budget.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Budget introuvable ou accès refusé.');
    await this.prisma.budget.delete({ where: { id } });
    return { deleted: true, id };
  }

  private async withProgress(userId: string, budget: any) {
    const spentAgg = await this.prisma.transaction.aggregate({
      _sum: { amount: true },
      where: {
        userId,
        type: 'EXPENSE',
        status: 'VALIDATED', // RG-006 : dépenses validées uniquement
        transactionDate: { gte: budget.startDate, lte: budget.endDate },
        ...(budget.categoryId ? { categoryId: budget.categoryId } : {}),
      },
    });
    const spent = Number(spentAgg._sum.amount ?? 0);
    const amount = Number(budget.amount);
    return {
      ...budget,
      spent,
      remaining: Math.round((amount - spent) * 100) / 100,
      consumptionPct: budgetConsumption(spent, amount), // null si budget nul (section 8)
    };
  }

  // Synthèse de tous les budgets actifs (tableau de bord).
  async overview(userId: string) {
    const now = new Date();
    const budgets = await this.prisma.budget.findMany({
      where: { userId, startDate: { lte: now }, endDate: { gte: now } },
      include: { category: true },
    });
    return Promise.all(budgets.map((b) => this.withProgress(userId, b)));
  }
}
