// Tests unitaires — enveloppes Kakeibo (§A/§L) : périodes, report du non-dépensé,
// statuts d'alerte. Logique pure → aucune dépendance base de données.
import { computeEnvelope, periodWindow } from '../src/finance/envelope.rules';

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe('periodWindow', () => {
  test('mensuel : bornes du mois calendaire + période précédente', () => {
    const w = periodWindow('MONTHLY', d('2026-12-15'));
    expect(w.key).toBe('2026-12');
    expect(w.start.toISOString().slice(0, 10)).toBe('2026-12-01');
    expect(w.end.toISOString().slice(0, 10)).toBe('2026-12-31');
    expect(w.prevStart.toISOString().slice(0, 10)).toBe('2026-11-01');
    expect(w.prevEnd.toISOString().slice(0, 10)).toBe('2026-11-30');
  });

  test('mensuel : transit année (janvier → décembre précédent)', () => {
    const w = periodWindow('MONTHLY', d('2027-01-05'));
    expect(w.prevStart.toISOString().slice(0, 10)).toBe('2026-12-01');
    expect(w.key).toBe('2027-01');
  });

  test('hebdomadaire : lundi → dimanche (règle ISO)', () => {
    const w = periodWindow('WEEKLY', d('2026-12-16')); // mercredi
    expect(w.start.toISOString().slice(0, 10)).toBe('2026-12-14');
    expect(w.end.toISOString().slice(0, 10)).toBe('2026-12-20');
    expect(w.prevStart.toISOString().slice(0, 10)).toBe('2026-12-07');
    expect(/\d{4}-W\d{2}$/.test(w.key)).toBe(true);
  });

  test('hebdomadaire : dimanche appartient à la semaine ISO précédente', () => {
    const w = periodWindow('WEEKLY', d('2026-12-13')); // dimanche
    expect(w.start.toISOString().slice(0, 10)).toBe('2026-12-07');
    expect(w.end.toISOString().slice(0, 10)).toBe('2026-12-13');
  });

  test('annuel : année calendaire', () => {
    const w = periodWindow('ANNUAL', d('2026-07-01'));
    expect(w.key).toBe('2026');
    expect(w.start.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(w.end.toISOString().slice(0, 10)).toBe('2026-12-31');
  });
});

describe('computeEnvelope', () => {
  test('enveloppe simple (créée depuis peu, pas de période précédente) : dispo 250, OK', () => {
    // prevPeriodActive=false → aucun report fantôme même si carryOver=true.
    const r = computeEnvelope(400, true, 0, 150, 0, 0, false);
    expect(r.allocated).toBe(400);
    expect(r.carryIn).toBe(0);
    expect(r.available).toBe(250);
    expect(r.consumptionPct).toBe(37.5);
    expect(r.status).toBe('OK');
  });

  test('report du non-dépensé : période précédente épargne 100 → carryIn +100', () => {
    const r = computeEnvelope(400, true, 300, 50, 0, 0);
    expect(r.carryIn).toBe(100);          // 400 - 300 du mois précédent
    expect(r.available).toBe(450);        // 400 + 100 - 50
  });

  test('report désactivé : carryIn forcé à 0 même si reste', () => {
    const r = computeEnvelope(400, false, 100, 50, 0, 0);
    expect(r.carryIn).toBe(0);
    expect(r.available).toBe(350);
  });

  test('dépassi : dépenses > dotation + report → EXCEEDED', () => {
    const r = computeEnvelope(400, false, 0, 520, 0, 0);
    expect(r.available).toBe(-120);
    expect(r.consumptionPct).toBe(130);
    expect(r.status).toBe('EXCEEDED');
  });

  test('alerte préventive : ≥ 80 % → WARNING', () => {
    const r = computeEnvelope(400, false, 0, 330, 0, 0);
    expect(r.consumptionPct).toBe(82.5);
    expect(r.status).toBe('WARNING');
    expect(r.available).toBe(70);
  });

  test('transferts : sortants réduisent le disponible, entrants l’augmentent', () => {
    const r = computeEnvelope(400, false, 0, 100, 120, 50);
    expect(r.available).toBe(230); // 400 - 100 - 120 + 50
  });

  test('dotation nulle → pourcentage non calculable (pas de division par zéro)', () => {
    const r = computeEnvelope(0, false, 0, 0, 0, 0);
    expect(r.consumptionPct).toBeNull();
    expect(r.status).toBe('OK');
  });

  test('enveloppe active depuis la période précédente → report du non-dépensé effectif', () => {
    const r = computeEnvelope(400, true, 120, 90, 0, 0, true); // période préc. : dépensé 120 sur 400
    expect(r.carryIn).toBe(280); // 400 - 120
    expect(r.available).toBe(590); // 400 + 280 - 90
  });

  test('période précédente déjà négative → carryIn borné à 0 (pas de dette reportée)', () => {
    const r = computeEnvelope(400, true, 600, 100, 0, 0);
    expect(r.carryIn).toBe(0); // max(0, 400-600)
    expect(r.available).toBe(300);
  });
});
