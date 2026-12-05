// Service d'authentification : inscription, connexion par cookie de session,
// réinitialisation de mot de passe et isolation RGPD (4.1 / section 9).
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  checkLoginRateLimit,
  generateSessionToken,
  hashPassword,
  sha256,
  validatePasswordPolicy,
  verifyPassword,
} from '../common/security';
import { RegisterDto } from './dto';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // session de 7 jours

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    const passwordError = validatePasswordPolicy(dto.password);
    if (passwordError) throw new ConflictException(passwordError);

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) throw new ConflictException('Une adresse e-mail est déjà enregistrée.');

    const user = await this.prisma.user.create({
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email.toLowerCase(),
        passwordHash: await hashPassword(dto.password),
      },
    });
    // Production : envoyer l'e-mail de vérification (AUTH-05) via le provider mail configuré.
    return { id: user.id, email: user.email };
  }

  async login(email: string, password: string, ip: string) {
    if (!checkLoginRateLimit(ip)) throw new ConflictException('Trop de tentatives, réessayez plus tard.');

    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Pas d'énumération de comptes : même réponse générique si inconnu ou mot de passe faux.
    if (!user) throw new NotFoundException('Identifiants invalides.');

    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) throw new NotFoundException('Identifiants invalides.');

    const { token, tokenHash } = generateSessionToken();
    await this.prisma.session.create({
      data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
    });

    return { sessionToken: token, user: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email } };
  }

  // AUTH-03 : suppression du côté serveur (la session est aussi effacée côté client par le cookie expiré).
  async logout(token: string) {
    if (!token) return;
    await this.prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }

  // Résolution du cookie de session -> utilisateur authentifié (ou null).
  async validateSession(token: string) {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({ where: { tokenHash: sha256(token) } });
    if (!session || session.expiresAt < new Date()) return null;
    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.deletedAt) return null;
    return user;
  }

  // RGPD - portabilité : export complet des données de l'utilisateur (3.10).
  async requestDataExport(userId: string) {
    const data = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { accounts: true, transactions: true, budgets: true, savingsGoals: true, categories: true },
    });
    if (!data) throw new NotFoundException('Utilisateur introuvable.');
    return data;
  }

  // Droit à l'effacement : marquage logique puis purge des données liées (politique de conservation).
  async deleteAccount(userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.session.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.attachments.deleteMany({ where: { userId } });
      await tx.auditLog.updateMany({ where: { userId }, data: { userId: null } });
      await tx.user.update({ where: { id: userId }, data: { deletedAt: new Date(), emailVerifiedAt: null, passwordHash: '' } });
    });
  }
}
