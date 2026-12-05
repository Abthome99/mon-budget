// Service des transferts : RG-004 (débit source / crédit destination) en transaction atomique.
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateTransferDto } from './dto';

@Injectable()
export class TransfersService {
  constructor(private readonly prisma: PrismaService) {}

  async transfer(userId: string, dto: CreateTransferDto) {
    if (dto.sourceAccountId === dto.destinationAccountId) {
      throw new BadRequestException('Le compte source et le compte destination doivent être différents.');
    }

    const accounts = await this.prisma.account.findMany({
      where: { id: { in: [dto.sourceAccountId, dto.destinationAccountId] }, userId },
    });
    if (accounts.length !== 2) throw new BadRequestException('Compte source ou destination introuvable.');
    const source = accounts.find((a) => a.id === dto.sourceAccountId)!;
    const target = accounts.find((a) => a.id === dto.destinationAccountId)!;

    const amount = Number(dto.amount);
    if (!(amount > 0)) throw new BadRequestException('Le montant doit être strictement positif.');

    // Transaction atomique : les deux écritures réussissent ensemble ou pas du tout (RG-004).
    return this.prisma.$transaction(async (tx) => {
      const txRow = await tx.transaction.create({
        data: {
          userId,
          accountId: dto.sourceAccountId,
          destinationAccountId: dto.destinationAccountId,
          type: 'TRANSFER',
          amount,
          transactionDate: new Date(dto.transactionDate),
          source: 'MANUAL',
          status: 'VALIDATED',
          description: dto.description ?? null,
        },
      });
      // Note : un seul enregistrement suffit ; le solde des deux comptes est calculé
      // depuis les transactions (source = sortie, destination = entrée).
      return {
        transactionId: txRow.id,
        source: { accountId: source.id, name: source.name },
        target: { accountId: target.id, name: target.name },
        amount,
      };
    });
  }
}
