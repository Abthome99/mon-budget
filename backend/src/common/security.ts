// Utilitaires de sécurité : hachage Argon2id, sessions aléatoires, empreintes
import { randomBytes, createHash, timingSafeEqual } from 'crypto';
import * as argon2 from 'argon2';

// Politique de mot de passe (4.1) : min 8 caractères, majuscule, minuscule, chiffre et caractère spécial recommandés.
const PASSWORD_MIN_LENGTH = 8;

export function validatePasswordPolicy(password: string): string | null {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return `Le mot de passe doit contenir au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (!/[A-Z]/.test(password)) return 'Le mot de passe doit contenir au moins une majuscule.';
  if (!/[a-z]/.test(password)) return 'Le mot de passe doit contenir au moins une minuscule.';
  if (!/[0-9]/.test(password)) return 'Le mot de passe doit contenir au moins un chiffre.';
  return null;
}

export function hashPassword(plain: string): Promise<string> {
  // Argon2id : standard recommandé (OWASP) - jamais de stockage en clair.
  return argon2.hash(plain, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

// Token de session : 32 octets aléatoires, stocké haché en base (-cookie HttpOnly).
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('hex');
  return { token, tokenHash: sha256(token) };
}

// Comparaison à temps constant pour les empreintes/hashes.
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

// Rate limiting simple en mémoire (9.1 : limitation des tentatives de connexion).
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
export function checkLoginRateLimit(ip: string, maxAttempts = 10, windowMs = 15 * 60_000): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return true; // autorisé
  }
  entry.count += 1;
  return entry.count <= maxAttempts;
}
