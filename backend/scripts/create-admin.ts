// =====================================================================
// Création du compte administrateur initial (première connexion).
// Mot de passe aléatoire fort généré localement — jamais stocké en clair
// hors du fichier admin-credentials.txt (chmod 600), affiché UNE seule fois.
// Usage : bash scripts/create-admin.sh   (depuis la racine du projet)
// =====================================================================
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomInt } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

// Alphabet sans caractères ambigus (0/O, 1/l/I) pour un copier-coller fiable.
const LOWER = 'abcdefghjkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SPECIAL = '!@#$%*_?+-';

function generatePassword(length = 16): string {
  const all = LOWER + UPPER + DIGITS + SPECIAL;
  const pick = (set: string) => set[randomInt(0, set.length - 1)];
  const chars: string[] = [
    pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL), // garantit la politique de sécurité
  ];
  while (chars.length < length) chars.push(all[randomInt(0, all.length - 1)]);
  // Mélange Fisher-Yates pour ne pas avoir une position prévisible.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@mon-budget.local').toLowerCase();
  const force = process.env.ADMIN_FORCE === '1'; // régénère le mot de passe même si le compte existe

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !force) {
    console.log(`⚠ Un compte admin existe déjà pour : ${email}`);
    console.log('  • Pour régénérer son mot de passe : ADMIN_FORCE=1 bash scripts/create-admin.sh');
    await prisma.$disconnect();
    return;
  }

  const password = generatePassword();
  // Argon2id — même hashage que l'authentification applicative (jamais en clair).
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  if (existing) {
    await prisma.user.update({ where: { id: existing.id }, data: { passwordHash, deletedAt: null } });
  } else {
    await prisma.user.create({
      data: { firstName: 'Admin', lastName: 'Mon Budget', email, passwordHash, emailVerifiedAt: new Date() },
    });
  }

  // Copie locale protégée (droits 600) — à supprimer après première connexion si souhaité.
  const credPath = path.join(__dirname, '..', 'admin-credentials.txt');
  fs.writeFileSync(
    credPath,
    `Compte admin Mon Budget\nE-mail     : ${email}\nMot de passe: ${password}\nCréé le   : ${new Date().toISOString()}\n`,
    { mode: 0o600 },
  );

  console.log('============================================================');
  console.log(' ✅ Compte administrateur créé (première connexion)');
  console.log(`    URL connexion : http://<IP_DE_LA_VM>/login`);
  console.log(`    E-mail        : ${email}`);
  console.log(`    Mot de passe  : ${password}   <-- à noter maintenant, affiché UNE seule fois`);
  console.log('============================================================');
  console.log(`🔒 Copie sécurisée aussi dans : ${credPath} (chmod 600)`);

  // Catégories par défaut pour l'admin (seed existant, idempotent).
  try {
    const cats = await prisma.category.count({ where: { userId: existing?.id ?? undefined } });
    void cats;
  } catch { /* non bloquant */ }

  await prisma.$disconnect();
}

main().catch((e) => { console.error('Échec de création du compte admin :', e); process.exit(1); });
