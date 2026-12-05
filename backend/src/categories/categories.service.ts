// Catégories personnalisables (4.5) : fournies par défaut, archivées si utilisées,
// jamais supprimées avec perte d'historique.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryType } from '@prisma/client';

export interface CategoryInput {
  name: string;
  type: CategoryType;
  color?: string;
  icon?: string;
}

// Catégories V1 fournies par le seed (référentiel utilisateur).
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    return this.prisma.category.findMany({ where: { userId }, orderBy: { name: 'asc' } });
  }

  async create(userId: string, dto: CategoryInput) {
    const exists = await this.prisma.category.findUnique({ where: { userId_name_type: { userId, name: dto.name, type: dto.type } } });
    if (exists) throw new BadRequestException('Cette catégorie existe déjà.');
    return this.prisma.category.create({
      data: { userId, name: dto.name, type: dto.type, color: dto.color ?? '#64748B', icon: dto.icon ?? 'tag' },
    });
  }

  async update(userId: string, id: string, dto: Partial<CategoryInput>) {
    const existing = await this.prisma.category.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Catégorie introuvable ou accès refusé.');
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  // RG : catégorie utilisée => archivage (préserve l'historique des transactions et budgets).
  async remove(userId: string, id: string) {
    const existing = await this.prisma.category.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Catégorie introuvable ou accès refusé.');
    const usage = await this.prisma.transaction.count({ where: { categoryId: id, userId } })
      + await this.prisma.budget.count({ where: { categoryId: id, userId } });
    if (usage > 0) {
      return this.prisma.category.update({ where: { id }, data: { archivedAt: new Date() } });
    }
    await this.prisma.category.delete({ where: { id } });
    return { deleted: true, id };
  }
}
