// Tests unitaires - détection des doublons (11.1 : REC-09 Critique).
import { buildDedupeHash, normalizeLabel, amountToCents } from '../src/finance/dedupe';

describe('normalizeLabel', () => {
  test('minuscules et espaces normalisés', () => {
    expect(normalizeLabel('  Courses   CARREFOUR ')).toBe('courses carrefour');
  });
  test('accents retirés', () => {
    expect(normalizeLabel('ABONNEMENT INTERNET')).toBe('abonnement internet');
    expect(normalizeLabel('Électricité')).toBe('electricite');
  });
  test('ponctuation supprimée', () => {
    expect(normalizeLabel('CB*1234!PAYEZ-LE 05/12')).toBe('cb 1234 payez le 05 12');
  });
});

describe('buildDedupeHash', () => {
  const base = { accountId: 'acct-1', transactionDate: '2026-12-02', amount: 85.5, label: 'Courses Carrefour' };

  test('mêmes données -> même empreinte', () => {
    expect(buildDedupeHash(base)).toBe(buildDedupeHash({ ...base }));
  });
  test('libellé avec casse/espaces différente -> même empreinte (doublon)', () => {
    expect(buildDedupeHash(base)).toBe(buildDedupeHash({ ...base, label: 'courses   carrefour' }));
  });
  test('date différente -> empreintes différentes', () => {
    expect(buildDedupeHash(base)).not.toBe(buildDedupeHash({ ...base, transactionDate: '2026-12-03' }));
  });
  test('compte différent -> empreintes différentes (RG-008)', () => {
    expect(buildDedupeHash(base)).not.toBe(buildDedupeHash({ ...base, accountId: 'acct-2' }));
  });
  test('montant légèrement différent -> empreintes différentes', () => {
    expect(buildDedupeHash(base)).not.toBe(buildDedupeHash({ ...base, amount: 85.51 }));
  });
  test('référence bancaire distinguante prise en compte', () => {
    const a = buildDedupeHash({ ...base, externalReference: null });
    const b = buildDedupeHash({ ...base, externalReference: 'REF999' });
    expect(a).not.toBe(b);
  });
});
