// Service récurrents (16.1 Firefly III) : CRUD + génération automatique idempotente.
// La génération est déclenchée à la lecture de la liste (« rattrapage » des échéances
// échues jusqu'à aujourd'hui) et via un endpoint explicite POST /recurring/run.
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { TransactionType } from "@prisma/client";
import type { CreateRecurringDto, UpdateRecurringDto } from "./dto";
import { listOccurrences, toISODate, upcomingNext } from "../finance/recurring.rules";

@Injectable()
export class RecurringService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertOwned(userId: string, dto: any) {
    const account = await this.prisma.account.findFirst({ where: { id: dto.accountId, userId } });
    if (!account) throw new NotFoundException("Compte introuvable ou accès refusé.");
    if (dto.destinationAccountId) {
      const dst = await this.prisma.account.findFirst({ where: { id: dto.destinationAccountId, userId } });
      if (!dst) throw new NotFoundException("Compte destination introuvable ou accès refusé.");
    }
    if (dto.categoryId) {
      const cat = await this.prisma.category.findFirst({ where: { id: dto.categoryId, userId } });
      if (!cat) throw new NotFoundException("Catégorie introuvable ou accès refusé.");
    }
    if (dto.envelopeId) {
      const env = await this.prisma.envelope.findFirst({ where: { id: dto.envelopeId, userId } });
      if (!env) throw new NotFoundException("Enveloppe introuvable ou accès refusé.");
    }
  }

  async list(userId: string) {
    const rules = await this.prisma.recurringTransaction.findMany({
      where: { userId },
      orderBy: [{ isActive: "desc" }, { startDate: "asc" }],
      include: { account: true, category: true, envelope: true },
    });
    const todayISO = toISODate(new Date());
    return rules.map((r) => ({
      ...r,
      amount: Number(r.amount),
      nextDueISO: r.isActive ? upcomingNext((r.nextRunDate ?? r.startDate).toISOString().slice(0, 10), r.frequency, todayISO) : null,
      expired: !!r.endDate && r.endDate < new Date(todayISO + "T00:00:00Z"),
    }));
  }

  async create(userId: string, dto: CreateRecurringDto) {
    await this.assertOwned(userId, { accountId: dto.accountId, destinationAccountId: dto.destinationAccountId, categoryId: dto.categoryId, envelopeId: dto.envelopeId });
    if (dto.type === TransactionType.TRANSFER) {
      if (!dto.destinationAccountId) throw new BadRequestException("destinationAccountId est obligatoire pour un TRANSFER.");
      if (dto.destinationAccountId === dto.accountId) throw new BadRequestException("Comptes source et destination identiques.");
    }
    const amount = Number(dto.amount);
    if (!(amount > 0)) throw new BadRequestException("Le montant doit être strictement positif.");
    if (dto.endDate && dto.endDate < dto.startDate) throw new BadRequestException("La date de fin ne peut pas précéder la date de début.");

    const rule = await this.prisma.recurringTransaction.create({
      data: {
        userId,
        name: dto.name,
        description: dto.description ?? null,
        type: dto.type,
        amount,
        accountId: dto.accountId,
        destinationAccountId: dto.type === TransactionType.TRANSFER ? dto.destinationAccountId : null,
        categoryId: dto.categoryId ?? null,
        envelopeId: dto.envelopeId ?? null,
        frequency: dto.frequency,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
      },
    });

    // Rattrapage immédiat des échéances échues (même en cas de création tardive).
    const generated = await this.generateForRule(rule);
    return { rule, generated };
  }

  async update(userId: string, id: string, dto: UpdateRecurringDto) {
    const existing = await this.prisma.recurringTransaction.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException("Récurrence introuvable ou accès refusé.");

    const data: any = {};
    for (const key of ["name", "description", "type", "accountId", "destinationAccountId", "categoryId", "envelopeId", "frequency", "isActive"]) {
      if (dto[key as keyof UpdateRecurringDto] !== undefined) data[key] = dto[key as keyof UpdateRecurringDto];
    }
    if (dto.amount !== undefined) data.amount = Number(dto.amount);
    if (dto.startDate !== undefined) data.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined) data.endDate = dto.endDate ? new Date(dto.endDate) : null;

    // Vérification des références si les comptes/champs changent.
    const merged = { ...existing, ...data };
    await this.assertOwned(userId, { accountId: merged.accountId, destinationAccountId: merged.destinationAccountId ?? undefined, categoryId: merged.categoryId ?? undefined, envelopeId: merged.envelopeId ?? undefined });

    if (data.type === TransactionType.TRANSFER && !merged.destinationAccountId) throw new BadRequestException("destinationAccountId est obligatoire pour un TRANSFER.");
    if (data.amount !== undefined && !(Number(dto.amount) > 0)) throw new BadRequestException("Le montant doit être strictement positif.");

    const updated = await this.prisma.recurringTransaction.update({ where: { id }, data });
    return updated;
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.recurringTransaction.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException("Récurrence introuvable ou accès refusé.");
    // Suppression de la règle : les transactions DÉJÀ générées sont conservées
    // (recurringSourceId passe à null via onDelete: SetNull — traçabilité préservée).
    await this.prisma.recurringTransaction.delete({ where: { id } });
    return { deleted: true, id };
  }

  /** Génère les transactions échues d'une règle (idempotent : contrainte unique source+date). */
  private async generateForRule(rule: any): Promise<{ created: number; skipped: number }> {
    const todayISO = toISODate(new Date());
    const startISO = rule.startDate.toISOString().slice(0, 10);
    // Échéances déjà traitées : nextRunDate (ou startDate si jamais générée).
    const dueDates = listOccurrences(startISO, rule.frequency, todayISO, rule.endDate ? rule.endDate.toISOString().slice(0, 10) : null);
    // Idempotence : nextRunDate stocke la DERNIÈRE échéance traitée — tout ce qui est
    // <= est déjà généré (double filet : contrainte unique recurringSourceId+date en BD).
    const lastDoneISO = rule.nextRunDate ? rule.nextRunDate.toISOString().slice(0, 10) : null;

    let created = 0;
    let skipped = 0;
    let lastDate: string | null = null;
    for (const dateISO of dueDates) {
      if (lastDoneISO && dateISO <= lastDoneISO) { skipped++; continue; }
      const exists = await this.prisma.transaction.findFirst({ where: { recurringSourceId: rule.id, transactionDate: new Date(`${dateISO}T00:00:00Z`) } });
      if (exists) { skipped++; lastDate = dateISO; continue; } // idempotence BD
      await this.prisma.transaction.create({
        data: {
          userId: rule.userId,
          type: rule.type,
          amount: rule.amount,
          accountId: rule.accountId,
          destinationAccountId: rule.type === TransactionType.TRANSFER ? rule.destinationAccountId : null,
          categoryId: rule.categoryId ?? null,
          envelopeId: rule.envelopeId ?? null,
          transactionDate: new Date(`${dateISO}T00:00:00Z`),
          description: rule.description ?? `[${rule.name}]`,
          source: "RECURRING",
          status: "VALIDATED",
          recurringSourceId: rule.id,
        },
      });
      created++;
      lastDate = dateISO;
    }

    if (lastDate || created > 0) {
      await this.prisma.recurringTransaction.update({
        where: { id: rule.id },
        data: { nextRunDate: lastDate ? new Date(lastDate) : null, lastGeneratedAt: new Date() },
      });
    }
    return { created, skipped };
  }

  /** Exécution globale : toutes les règles actives de l'utilisateur. */
  async runAll(userId: string) {
    const rules = await this.prisma.recurringTransaction.findMany({ where: { userId, isActive: true } });
    let created = 0;
    const perRule: Array<{ id: string; name: string; created: number }> = [];
    for (const rule of rules) {
      const r = await this.generateForRule(rule);
      created += r.created;
      perRule.push({ id: rule.id, name: rule.name, created: r.created });
    }
    return { totalCreated: created, perRule };
  }
}
