// Service d'épargne (4.8) : suivi indépendant des soldes réels (RG-006).
// Une contribution peut référencer un transfert réel existant, mais n'en crée pas un.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SavingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const goals = await this.prisma.savingsGoal.findMany({ where: { userId }, include: { contributions: true } });
    return goals.map((g) => this.withProgress(g));
  }

  private withProgress(g: any) {
    const saved = g.contributions.reduce((sum: number, c: any) => sum + Number(c.amount), 0);
    const target = Number(g.targetAmount);
    return {
      ...g,
      saved: Math.round(saved * 100) / 100,
      remaining: Math.max(0, Math.round((target - saved) * 100) / 100),
      progressPct: target > 0 ? Math.min(100, Math.round((saved / target) * 1000) / 10) : 0,
    };
  }

  async create(userId: string, dto: { name: string; targetAmount: number; targetDate?: string }) {
    if (!(dto.targetAmount > 0)) throw new BadRequestException('Le montant cible doit être positif.');
    return this.prisma.savingsGoal.create({ data: { userId, name: dto.name, targetAmount: dto.targetAmount, targetDate: dto.targetDate ? new Date(dto.targetDate) : null } });
  }

  async update(userId: string, id: string, dto: Partial<{ name: string; targetAmount: number; targetDate: string; status: any }>) {
    await this.assertOwned(userId, id);
    return this.prisma.savingsGoal.update({ where: { id }, data: dto as any });
  }

  // Archiver plutôt que supprimer (préserve l'historique des contributions).
  async archive(userId: string, id: string) {
    await this.assertOwned(userId, id);
    return this.prisma.savingsGoal.update({ where: { id }, data: { status: 'ARCHIVED' } });
  }

  // Ajout de contribution ; si transactionId fourni, doit appartenir à l'utilisateur et exister.
  async addContribution(userId: string, goalId: string, dto: { amount: number; contributionDate: string; transactionId?: string }) {
    await this.assertOwned(userId, goalId);
    if (!(dto.amount > 0)) throw new BadRequestException('Le montant de la contribution doit être positif.');

    if (dto.transactionId) {
      const tx = await this.prisma.transaction.findFirst({ where: { id: dto.transactionId, userId } });
      if (!tx) throw new NotFoundException('Transaction associée introuvable ou accès refusé.');
    }

    const contribution = await this.prisma.savingsContribution.create({
      data: {
        goalId,
        amount: dto.amount,
        contributionDate: new Date(dto.contributionDate),
        transactionId: dto.transactionId ?? null,
      },
    });

    // Progression mise à jour ; marquage automatique si cible atteinte.
    // NB : findUnique ci-dessous est exécuté APRÈS la création de la contribution,
    // donc `goal.contributions` la contient DÉJÀ — ne pas la ré-ajouter (double comptage).
    const goal = await this.prisma.savingsGoal.findUnique({ where: { id: goalId }, include: { contributions: true } });
    const saved = goal!.contributions.reduce((s, c) => s + Number(c.amount), 0);
    if (saved >= Number(goal!.targetAmount) && goal!.status === 'ACTIVE') {
      await this.prisma.savingsGoal.update({ where: { id: goalId }, data: { status: 'COMPLETED' } });
    }

    // Additionatif : renvoie aussi la contribution créée (utile pour son id côté client).
    return { ...this.withProgress(goal), contribution };
  }

  async progress(userId: string, goalId: string) {
    const g = await this.prisma.savingsGoal.findFirst({ where: { id: goalId, userId }, include: { contributions: true } });
    if (!g) throw new NotFoundException('Objectif introuvable ou accès refusé.');
    return this.withProgress(g);
  }

  // Suppression d'une contribution manuelle (CRUD complet type Firefly III).
  // La propriété du goal est vérifiée via assertOwned ; si la cible n'est plus atteinte,
  // l'objectif COMPLETED repasse en ACTIVE pour rester cohérent.
  async removeContribution(userId: string, goalId: string, contributionId: string) {
    await this.assertOwned(userId, goalId);
    const existing = await this.prisma.savingsContribution.findFirst({
      where: { id: contributionId, goalId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Contribution introuvable ou accès refusé.');

    await this.prisma.savingsContribution.delete({ where: { id: existing.id } });

    const g = await this.prisma.savingsGoal.findUnique({ where: { id: goalId }, include: { contributions: true } });
    const saved = (g?.contributions ?? []).reduce((s, c) => s + Number(c.amount), 0);
    if (g && g.status === 'COMPLETED' && saved < Number(g.targetAmount)) {
      await this.prisma.savingsGoal.update({ where: { id: goalId }, data: { status: 'ACTIVE' } });
    }
    return this.withProgress(g!);
  }

  private async assertOwned(userId: string, goalId: string) {
    const found = await this.prisma.savingsGoal.findFirst({ where: { id: goalId, userId } });
    if (!found) throw new NotFoundException('Objectif introuvable ou accès refusé.');
  }
}
