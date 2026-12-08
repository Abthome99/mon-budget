// =====================================================================
// Service des enveloppes budgétaires Kakeibo (spec §A).
//
// Principe directeur (§K — aucune double comptabilisation) :
// l'état d'une enveloppe est TOUJOURS DÉRIVÉ à la lecture de
// transactions validées + transferts entre enveloppes. Il n'existe
// aucun solde stocké qui pourrait diverger : "réinitialisation selon
// la période" et "report du non-dépensé" sont donc automatiques et
// sans tâche planifiée (pas besoin de cron).
// =====================================================================
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TransactionType } from '@prisma/client';
import { computeEnvelope, periodWindow, type PeriodWindow } from '../finance/envelope.rules';
import { CreateEnvelopeDto, TransferEnvelopeDto, UpdateEnvelopeDto } from './dto';

export interface EnvelopeState extends ReturnType<typeof computeEnvelope> {
  id: string;
  name: string;
  icon: string;
  color: string;
  periodType: string;
  carryOver: boolean;
  targetDate?: string | null;
  createdAt: string;
  periodKey: string;
  txCount: number; // nb de dépenses validées affectées à la période courante
}

@Injectable()
export class EnvelopesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Date de référence : aujourd'hui (fuseau serveur ; dates stockées = dates civiles). */
  private today(): Date { return new Date(); }

  // ------------------------------------------------------------------
  // État calculé d'une enveloppe pour la période courante + alertes idempotentes
  // ------------------------------------------------------------------
  private async computeState(userId: string, env: any, window?: PeriodWindow): Promise<EnvelopeState> {
    const w = window ?? periodWindow(env.periodType as any, this.today());

    const [spentAgg, prevSpentAgg, txCount, transfers] = await Promise.all([
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          userId, envelopeId: env.id, type: TransactionType.EXPENSE, status: 'VALIDATED',
          transactionDate: { gte: w.start, lte: w.end },
        },
      }),
      this.prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          userId, envelopeId: env.id, type: TransactionType.EXPENSE, status: 'VALIDATED',
          transactionDate: { gte: w.prevStart, lte: w.prevEnd },
        },
      }),
      this.prisma.transaction.count({
        where: {
          userId, envelopeId: env.id, type: TransactionType.EXPENSE, status: 'VALIDATED',
          transactionDate: { gte: w.start, lte: w.end },
        },
      }),
      this.prisma.envelopeTransfer.findMany({
        where: {
          userId,
          OR: [{ sourceId: env.id }, { targetId: env.id }],
          transferDate: { gte: w.start, lte: w.end },
        },
      }),
    ]);

    const spent = Number(spentAgg._sum.amount ?? 0);
    const prevSpent = Number(prevSpentAgg._sum.amount ?? 0);
    const out = transfers.filter((t) => t.sourceId === env.id).reduce((s, t) => s + Number(t.amount), 0);
    const inn = transfers.filter((t) => t.targetId === env.id).reduce((s, t) => s + Number(t.amount), 0);

    // Pas de report fantôme pour une enveloppe créée après le début de la période précédente.
    const prevPeriodActive = (env.createdAt as Date) <= w.prevStart;
    const computed = computeEnvelope(Number(env.amount), env.carryOver, prevSpent, spent, out, inn, prevPeriodActive);

    await this.raiseAlert(userId, env, w.key, computed);

    return {
      ...computed,
      id: env.id,
      name: env.name,
      icon: env.icon,
      color: env.color,
      periodType: env.periodType,
      carryOver: env.carryOver,
      targetDate: env.targetDate ? (env.targetDate as Date).toISOString().slice(0, 10) : null,
      createdAt: env.createdAt.toISOString(),
      periodKey: w.key,
      txCount,
    };
  }

  /** Alerte de dépassement — une seule notification par enveloppe ET par période (idempotence via payloadJson). */
  private async raiseAlert(userId: string, env: any, periodKey: string, computed: { consumptionPct: number | null; available: number }): Promise<void> {
    const pct = computed.consumptionPct;
    if (pct === null) return;

    let type: 'ENVELOPE_WARNING' | 'ENVELOPE_EXCEEDED' | null = null;
    let message: string | null = null;
    if (computed.available < 0 || pct >= 100) {
      type = 'ENVELOPE_EXCEEDED';
      message = `Enveloppe « ${env.name} » dépassée : consommation à ${Math.round(pct)} % (disponible ${computed.available.toFixed(2)} EUR).`;
    } else if (pct >= 80) {
      type = 'ENVELOPE_WARNING';
      message = `Enveloppe « ${env.name} » bientôt saturée : ${Math.round(pct)} % consommée (disponible ${computed.available.toFixed(2)} EUR).`;
    }
    if (!type || !message) return;

    // Idempotence : une seule alerte par enveloppe ET par période.
    // Vérification côté applicatif sur les dernières alertes du même type
    // (filtre JSON path non fiable en Prisma 5 pour ce cas).
    const recent = await this.prisma.notification.findMany({
      where: { userId, type },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { payloadJson: true },
    });
    const alreadyAlerted = recent.some((n) => {
      const p = n.payloadJson as any;
      return !!p && p.envelopeId === env.id && p.periodKey === periodKey;
    });
    if (alreadyAlerted) return;

    await this.prisma.notification.create({
      data: { userId, type, message, payloadJson: { envelopeId: env.id, periodKey } as any },
    });
  }

  private async getOwned(userId: string, id: string) {
    const env = await this.prisma.envelope.findFirst({ where: { id, userId } });
    if (!env) throw new NotFoundException('Enveloppe introuvable ou accès refusé.');
    return env;
  }

  // ------------------------------------------------------------------
  // API publique
  // ------------------------------------------------------------------
  async list(userId: string, includeArchived = false): Promise<EnvelopeState[]> {
    const envelopes = await this.prisma.envelope.findMany({
      where: { userId, ...(includeArchived ? { archivedAt: { not: null } } : { archivedAt: null }) },
      orderBy: { name: 'asc' },
    });
    return Promise.all(envelopes.map((e) => this.computeState(userId, e)));
  }

  /** Historique des mouvements d'une enveloppe : dépenses affectées + transferts (§A). */
  async movements(userId: string, id: string) {
    const env = await this.getOwned(userId, id);
    const [txs, transfers] = await Promise.all([
      this.prisma.transaction.findMany({
        where: { userId, envelopeId: id },
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        take: 100,
        include: { account: true },
      }),
      this.prisma.envelopeTransfer.findMany({
        where: { userId, OR: [{ sourceId: id }, { targetId: id }] },
        orderBy: { transferDate: 'desc' },
        take: 100,
      }),
    ]);

    return {
      envelope: await this.computeState(userId, env),
      transactions: txs.map((t) => ({
        id: t.id,
        date: (t.transactionDate as Date).toISOString().slice(0, 10),
        description: t.description,
        amount: Number(t.amount),
        type: t.type,
        status: t.status,
        accountName: (t as any).account?.name ?? null,
      })),
      transfers: transfers.map((t) => ({
        id: t.id,
        date: (t.transferDate as Date).toISOString().slice(0, 10),
        amount: Number(t.amount),
        direction: t.sourceId === id ? 'OUT' : 'IN',
        note: t.note,
      })),
    };
  }

  async create(userId: string, dto: CreateEnvelopeDto) {
    const env = await this.prisma.envelope.create({
      data: {
        userId,
        name: dto.name,
        icon: dto.icon ?? 'wallet',
        color: dto.color ?? '#6366f1',
        periodType: dto.periodType as any,
        amount: dto.amount,
        carryOver: dto.carryOver ?? true,
        targetDate: dto.targetDate ? new Date(dto.targetDate) : null,
      },
    });
    return this.computeState(userId, env);
  }

  async update(userId: string, id: string, dto: UpdateEnvelopeDto) {
    const env = await this.getOwned(userId, id);
    const updated = await this.prisma.envelope.update({
      where: { id: env.id },
      data: {
        name: dto.name ?? undefined,
        icon: dto.icon ?? undefined,
        color: dto.color ?? undefined,
        periodType: dto.periodType as any ?? undefined,
        amount: dto.amount ?? undefined,
        carryOver: dto.carryOver ?? undefined,
        targetDate: dto.targetDate !== undefined ? (dto.targetDate ? new Date(dto.targetDate) : null) : undefined,
      },
    });
    return this.computeState(userId, updated);
  }

  /** Archivage logique : les enveloppes archivées conservent leur historique (§K cohérence). */
  async archive(userId: string, id: string) {
    await this.getOwned(userId, id);
    await this.prisma.envelope.update({ where: { id }, data: { archivedAt: new Date() } });
    return { archived: true, id };
  }

  async restore(userId: string, id: string) {
    await this.getOwned(userId, id);
    await this.prisma.envelope.update({ where: { id }, data: { archivedAt: null } });
    return { restored: true, id };
  }

  /** Transfert entre enveloppes : débit la source, crédite la destination (atomique). */
  async transfer(userId: string, dto: TransferEnvelopeDto) {
    if (dto.sourceId === dto.targetId) throw new BadRequestException('Source et destination identiques.');
    const amount = Number(dto.amount);
    if (!(amount > 0)) throw new BadRequestException('Le montant doit être strictement positif.');

    return this.prisma.$transaction(async (tx) => {
      // Contrôle de disponibilité sur la source EN MÊME transaction (pas de course).
      const source = await tx.envelope.findFirst({ where: { id: dto.sourceId, userId } });
      if (!source) throw new NotFoundException('Enveloppe source introuvable ou accès refusé.');
      const target = await tx.envelope.findFirst({ where: { id: dto.targetId, userId } });
      if (!target) throw new NotFoundException('Enveloppe destination introuvable ou accès refusé.');

      const w = periodWindow(source.periodType as any, this.today());
      const [spentAgg, outAgg] = await Promise.all([
        tx.transaction.aggregate({
          _sum: { amount: true },
          where: {
            userId, envelopeId: source.id, type: TransactionType.EXPENSE, status: 'VALIDATED',
            transactionDate: { gte: w.start, lte: w.end },
          },
        }),
        tx.envelopeTransfer.aggregate({
          _sum: { amount: true },
          where: { userId, sourceId: source.id, transferDate: { gte: w.start, lte: w.end } },
        }),
      ]);

      const spent = Number(spentAgg._sum.amount ?? 0);
      const alreadyOut = Number(outAgg._sum.amount ?? 0);
      // Disponible = dotation + report − dépenses − transferts déjà sortants (report inclus si carryOver).
      const prevSpentAgg = await tx.transaction.aggregate({
        _sum: { amount: true },
        where: {
          userId, envelopeId: source.id, type: TransactionType.EXPENSE, status: 'VALIDATED',
          transactionDate: { gte: w.prevStart, lte: w.prevEnd },
        },
      });
      const prevSpent = Number(prevSpentAgg._sum.amount ?? 0);
      // Même règle anti-report-fantôme dans le contrôle de disponibilité du transfert.
      const prevPeriodActive = (source.createdAt as Date) <= w.prevStart;
      const carryIn = source.carryOver && prevPeriodActive ? Math.max(0, Number(source.amount) - prevSpent) : 0;
      const available = Number(source.amount) + carryIn - spent - alreadyOut;

      if (amount > available) {
        throw new BadRequestException(`Fonds insuffisants dans « ${source.name} » : disponible ${available.toFixed(2)} EUR pour un transfert de ${amount.toFixed(2)} EUR.`);
      }

      const created = await tx.envelopeTransfer.create({
        data: {
          userId,
          sourceId: dto.sourceId,
          targetId: dto.targetId,
          amount,
          transferDate: new Date(dto.transferDate),
          note: dto.note ?? null,
        },
      });

      return { transferId: created.id, sourceAvailableAfter: Math.round((available - amount) * 100) / 100 };
    });
  }
}
