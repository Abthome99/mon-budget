// Service transactions : CRUD, filtres paginés, recalcul des soldes (RG-009),
// vérification de propriété systématique (RG-010) et alertes budgétaires.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionType } from '@prisma/client';
import type { CreateTransactionDto, QueryTransactionsDto, UpdateTransactionDto } from './dto';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  // Vérifie existence + propriété ; jamais de fuite par ID d'un autre utilisateur.
  private async assertOwned(userId: string, accountId: string, categoryId?: string | null, envelopeId?: string | null) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new NotFoundException('Compte introuvable ou accès refusé.');
    if (categoryId) {
      const category = await this.prisma.category.findFirst({ where: { id: categoryId, userId } });
      if (!category) throw new NotFoundException('Catégorie introuvable ou accès refusé.');
    }
    if (envelopeId) {
      const envelope = await this.prisma.envelope.findFirst({ where: { id: envelopeId, userId } });
      if (!envelope) throw new NotFoundException('Enveloppe introuvable ou accès refusé.');
    }
  }

  async list(userId: string, q: QueryTransactionsDto) {
    const page = Math.max(1, Number(q.page ?? 1));
    const limit = Math.min(200, Math.max(1, Number(q.limit ?? 50)));

    const where: any = { userId };
    if (q.accountId) where.accountId = q.accountId;
    if (q.categoryId) where.categoryId = q.categoryId;
    if (q.type) where.type = q.type;
    if (q.startDate || q.endDate) {
      where.transactionDate = {};
      if (q.startDate) where.transactionDate.gte = new Date(q.startDate);
      if (q.endDate) where.transactionDate.lte = new Date(q.endDate);
    }
    if (q.search) where.description = { contains: q.search, mode: 'insensitive' };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { account: true, category: true, envelope: true },
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async create(userId: string, dto: CreateTransactionDto) {
    await this.assertOwned(userId, dto.accountId, dto.categoryId, dto.envelopeId);

    if (dto.type === TransactionType.TRANSFER) {
      if (!dto.destinationAccountId) throw new BadRequestException('destinationAccountId est obligatoire pour un transfert.');
      if (dto.destinationAccountId === dto.accountId) throw new BadRequestException('Comptes source et destination identiques.');
      await this.assertOwned(userId, dto.destinationAccountId);
    } else if (dto.type === TransactionType.INCOME && dto.categoryId) {
      // contrôle déjà fait dans assertOwned
    }

    const amount = Number(dto.amount);
    if (!(amount > 0)) throw new BadRequestException('Le montant doit être strictement positif.');

    const tx = await this.prisma.transaction.create({
      data: {
        userId,
        type: dto.type,
        amount,
        accountId: dto.accountId,
        destinationAccountId: dto.type === TransactionType.TRANSFER ? dto.destinationAccountId : null,
        categoryId: dto.categoryId ?? null,
        envelopeId: dto.envelopeId ?? null,
        transactionDate: new Date(dto.transactionDate),
        valueDate: dto.valueDate ? new Date(dto.valueDate) : null,
        description: dto.description ?? null,
        externalReference: dto.externalReference ?? null,
        source: 'MANUAL',
        status: 'VALIDATED', // saisie manuelle validée immédiatement
      },
    });

    // RG-009 : toute opération met à jour les indicateurs ; déclenche l'évaluation des budgets.
    this.evaluateBudgetAlerts(userId, dto.transactionDate).catch(() => undefined);
    return tx;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const existing = await this.prisma.transaction.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Transaction introuvable ou accès refusé.');
    if (dto.accountId || dto.categoryId || dto.envelopeId) await this.assertOwned(userId, dto.accountId ?? existing.accountId, dto.categoryId, dto.envelopeId);

    const updated = await this.prisma.transaction.update({
      where: { id },
      data: {
        ...dto,
        transactionDate: dto.transactionDate ? new Date(dto.transactionDate) : undefined,
        valueDate: dto.valueDate ? new Date(dto.valueDate) : undefined,
        modifiedAt: new Date(), // sert à l'annulation conditionnelle d'un lot (4.7)
      },
    });
    this.evaluateBudgetAlerts(userId, existing.transactionDate.toISOString()).catch(() => undefined);
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.transaction.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Transaction introuvable ou accès refusé.');
    await this.prisma.transaction.delete({ where: { id } }); // attachments en cascade
    this.evaluateBudgetAlerts(userId, existing.transactionDate.toISOString()).catch(() => undefined);
    return { deleted: true, id };
  }

  /**
   * Vérifie les budgets couvrant la date et déclenche les alertes (seuils 80/100 %).
   * Public : appelé aussi par BudgetsService à la création/modification d'un budget
   * (une alerte doit exister même sans nouvelle transaction, section 3.7 « Recevoir des alertes »).
   */
  async evaluateBudgetAlerts(userId: string, txDateISO: string) {
    const txDate = new Date(txDateISO);
    const budgets = await this.prisma.budget.findMany({ where: { userId } });
    for (const b of budgets) {
      if (txDate < b.startDate || txDate > b.endDate) continue;
      // seuil atteint : notification créée une fois par budget/threshold (idempotence par message)
      const spentAgg = await this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          userId,
          type: TransactionType.EXPENSE,
          status: 'VALIDATED',
          transactionDate: { gte: b.startDate, lte: b.endDate },
          ...(b.categoryId ? { categoryId: b.categoryId } : {}),
        },
      });
      const spent = Number(spentAgg._sum.amount ?? 0);
      const budgetAmount = Number(b.amount); // Prisma Decimal -> number pour la comparaison
      const pct = budgetAmount > 0 ? Math.round((spent / budgetAmount) * 100) : null;
      if (pct === null) continue;
      let message: string | null = null;
      if (pct >= 100) message = `Budget dépassé : ${spent.toFixed(2)} € sur ${Number(b.amount).toFixed(2)} € (${pct} %).`;
      else if (pct >= 80) message = `Alerte préventive : budget consommé à ${pct} %.`;
      if (!message) continue;
      const type = pct >= 100 ? 'BUDGET_EXCEEDED' : 'BUDGET_WARNING';
      const already = await this.prisma.notification.findFirst({
        where: { userId, type, message },
      });
      if (!already) {
        await this.prisma.notification.create({ data: { userId, type, message } });
      }
    }
  }
}
