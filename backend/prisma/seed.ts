// Seed : catégories V1 fournies par défaut pour chaque utilisateur.
// Exécuté via `prisma db seed` (package.json).
import { PrismaClient, CategoryType } from '@prisma/client';

const prisma = new PrismaClient();

export const DEFAULT_CATEGORIES: Array<{ name: string; type: CategoryType; color: string; icon: string }> = [
  // Dépenses (4.5)
  { name: 'Logement', type: CategoryType.EXPENSE, color: '#0EA5E9', icon: 'home' },
  { name: 'Alimentation', type: CategoryType.EXPENSE, color: '#22C55E', icon: 'shopping-cart' },
  { name: 'Transport', type: CategoryType.EXPENSE, color: '#F59E0B', icon: 'car' },
  { name: 'Santé', type: CategoryType.EXPENSE, color: '#EF4444', icon: 'heart-pulse' },
  { name: 'Loisirs', type: CategoryType.EXPENSE, color: '#A855F7', icon: 'gamepad' },
  { name: 'Shopping', type: CategoryType.EXPENSE, color: '#EC4899', icon: 'bag' },
  { name: 'Abonnements', type: CategoryType.EXPENSE, color: '#6366F1', icon: 'repeat' },
  { name: 'Éducation', type: CategoryType.EXPENSE, color: '#14B8A6', icon: 'book-open' },
  { name: 'Famille', type: CategoryType.EXPENSE, color: '#F97316', icon: 'users' },
  { name: 'Autres', type: CategoryType.EXPENSE, color: '#64748B', icon: 'tag' },
  // Revenus
  { name: 'Salaire', type: CategoryType.INCOME, color: '#16A34A', icon: 'banknote' },
  { name: 'Primes', type: CategoryType.INCOME, color: '#059669', icon: 'gift' },
  { name: 'Freelance', type: CategoryType.INCOME, color: '#0D9488', icon: 'laptop' },
  { name: 'Allocations', type: CategoryType.INCOME, color: '#0891B2', icon: 'hand-coins' },
  { name: 'Revenus locatifs', type: CategoryType.INCOME, color: '#7C3AED', icon: 'building' },
  { name: 'Remboursements', type: CategoryType.INCOME, color: '#2DD4BF', icon: 'undo-2' }, // identifiables séparément (7.6)
  { name: 'Autres revenus', type: CategoryType.INCOME, color: '#475569', icon: 'plus-circle' },
];

async function main() {
  // Les catégories sont créées PAR utilisateur à l'inscription (chaque espace est privé).
  // Ce script documentaire sert de référence + seed pour comptes de test.
  const users = await prisma.user.findMany({ where: { deletedAt: null } });
  for (const user of users) {
    for (const cat of DEFAULT_CATEGORIES) {
      await prisma.category.upsert({
        where: { userId_name_type: { userId: user.id, name: cat.name, type: cat.type } },
        update: {}, // ne jamais écraser les personnalisations
        create: { ...cat, userId: user.id, isDefault: true },
      });
    }
  }
  console.log(`Seed terminé : ${DEFAULT_CATEGORIES.length} catégories par utilisateur.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
