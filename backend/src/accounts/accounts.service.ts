// Service des comptes : CRUD, solde temps réel, transfert interne (RG-004).
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AccountType } from '@prisma/client';
import { CreateAccountDto, UpdateAccountDto } from './dto';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    return this.prisma.account.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(userId: string, dto: CreateAccountDto) {
    // RG-011 : V1 en EUR uniquement.
    if ((dto.description?.length ?? 0) > 500) {
      throw new BadRequestException('Description trop longue.');
    }
    return this.prisma.account.create({
      data: {
        userId,
        name: dto.name,
        type: dto.type,
        initialBalance: dto.initialBalance,
        description: dto.description,
        openedAt: dto.openedAt ? new Date(dto.openedAt) : null,
        currency: 'EUR',
      },
    });
  }

  // Vérification de propriété systématique (RG-010 / REC-13).
  async getOwned(userId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({ where: { id: accountId, userId } });
    if (!account) throw new NotFoundException('Compte introuvable ou accès refusé.');
    return account;
  }

  async update(userId: string, accountId: string, dto: UpdateAccountDto) {
    await this.getOwned(userId, accountId);
    return this.prisma.account.update({ where: { id: accountId }, data: dto });
  }

  // Archiver plutôt que supprimer (préserve l'historique des transactions).
  async archive(userId: string, accountId: string) {
    await this.getOwned(userId, accountId);
    return this.prisma.account.update({ where: { id: accountId }, data: { archivedAt: new Date() } });
  }

  // Restaurer un compte archivé (réactive l'accès sans perdre d'historique).
  async restore(userId: string, accountId: string) {
    await this.getOwned(userId, accountId);
    return this.prisma.account.update({ where: { id: accountId }, data: { archivedAt: null } });
  }

  // Solde = initial + revenus - dépenses + transferts entrants - sorties (section 8).
  async balance(userId: string, accountId: string) {
    const account = await this.getOwned(userId, accountId);
    if (account.archivedAt) return { archived: true, balance: Number(account.initialBalance) };

    const [incomeAgg, expenseAgg, transfers] = await Promise.all([
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { accountId, type: 'INCOME', status: 'VALIDATED' },
      }),
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { accountId, type: 'EXPENSE', status: 'VALIDATED' },
      }),
      this.prisma.transaction.findMany({
        where: {
          OR: [{ accountId, type: 'TRANSFER' }, { destinationAccountId: accountId, type: 'TRANSFER' }],
          status: 'VALIDATED',
        },
      }),
    ]);

    let balance = Number(account.initialBalance);
    for (const t of transfers) {
      if (t.accountId === accountId && t.destinationAccountId !== accountId) balance -= Number(t.amount);
      if (t.destinationAccountId === accountId && t.accountId !== accountId) balance += Number(t.amount);
    }
    balance += Number(incomeAgg._sum.amount ?? 0);
    balance -= Number(expenseAgg._sum.amount ?? 0);

    return { archived: false, balance: Math.round(balance * 100) / 100 };
  }
}
