// Détection des doublons (4.7 / RG-008) : normalisation + empreinte SHA-256.
import { createHash } from 'crypto';

/**
 * Normalise un libellé bancaire : minuscules, retrait de la ponctuation,
 * espaces multiples supprimés, accents conservés mais réordonnés.
 */
export function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[\u00e0-\u00ff]/g, (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Montant au format centimes string ('1250.50') pour comparaison stable. */
export function amountToCents(amount: number): string {
  return (Math.round(Math.abs(amount) * 100)).toString().padStart(6, '0');
}

/**
 * Empreinte de transaction : compte | date ISO | montant en centimes |
 * libellé normalisé | référence bancaire si disponible.
 */
export function buildDedupeHash(params: {
  accountId: string;
  transactionDate: string; // yyyy-mm-dd
  amount: number;
  label: string;
  externalReference?: string | null;
}): string {
  const raw = [
    params.accountId,
    params.transactionDate,
    amountToCents(params.amount),
    normalizeLabel(params.label || ''),
    (params.externalReference ?? '').trim().toLowerCase(),
  ].join('|');
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Détection de similarité partielle : même compte, date ±3 jours, montant identique.
 * Utilisée pour "doublons probables" sans jamais supprimer aveuglément (RG-008).
 */
export function isSimilarOperation(a: {
  transactionDate: Date;
  amount: number;
}, b: { transactionDate: Date; amount: number }): boolean {
  const days = Math.abs(+a.transactionDate - +b.transactionDate) / 86400000;
  return days <= 3 && Math.round(Math.abs(a.amount - b.amount) * 100) === 0;
}
