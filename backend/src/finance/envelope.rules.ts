// =====================================================================
// Règles pures des enveloppes Kakeibo (spec §A) — logique de calcul
// dérivée, SANS état mutable ni écriture en base : les fonctions sont
// testables unitairement (§L) et garantissent qu'une même dépense n'est
// jamais comptée deux fois (§K).
// =====================================================================

export type PeriodType = 'MONTHLY' | 'WEEKLY' | 'ANNUAL';

export interface PeriodWindow {
  start: Date;
  end: Date;      // inclus (bornes civiles Europe/Paris appliquées par les dates DATE)
  prevStart: Date;
  prevEnd: Date;
  key: string;    // identifiant stable de la période (ex. '2026-12' / '2026-W49' / '2026')
}

/** Fenêtre calendaire d'une enveloppe selon son type de période, pour une date de référence. */
export function periodWindow(periodType: PeriodType, ref: Date): PeriodWindow {
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth();

  if (periodType === 'MONTHLY') {
    const start = new Date(Date.UTC(y, m, 1));
    const end = new Date(Date.UTC(y, m + 1, 0));
    const prevStart = new Date(Date.UTC(y, m - 1, 1));
    const prevEnd = new Date(Date.UTC(y, m, 0));
    return { start, end, prevStart, prevEnd, key: `${y}-${String(m + 1).padStart(2, '0')}` };
  }

  if (periodType === 'WEEKLY') {
    // Semaine ISO : lundi → dimanche. getUTCDay() : 0=dim … 6=sam.
    const day = ref.getUTCDay();
    const offsetToMonday = day === 0 ? -6 : 1 - day;
    const start = new Date(Date.UTC(y, m, ref.getUTCDate() + offsetToMonday));
    const end = new Date(start.getTime()); end.setUTCDate(end.getUTCDate() + 6);
    const prevStart = new Date(start.getTime()); prevStart.setUTCDate(prevStart.getUTCDate() - 7);
    const prevEnd = new Date(prevStart.getTime()); prevEnd.setUTCDate(prevEnd.getUTCDate() + 6);
    // Clé ISO simplifiée : année-semaine à partir du jeudi de la semaine (règle ISO).
    const thursday = new Date(start.getTime()); thursday.setUTCDate(thursday.getUTCDate() + 3);
    const isoYear = thursday.getUTCFullYear();
    const jan1 = new Date(Date.UTC(isoYear, 0, 1));
    const weekNo = Math.ceil(((thursday.getTime() - jan1.getTime()) / 86400000 + 1) / 7);
    return { start, end, prevStart, prevEnd, key: `${isoYear}-W${String(weekNo).padStart(2, '0')}` };
  }

  // ANNUAL
  const start = new Date(Date.UTC(y, 0, 1));
  const end = new Date(Date.UTC(y, 11, 31));
  const prevStart = new Date(Date.UTC(y - 1, 0, 1));
  const prevEnd = new Date(Date.UTC(y - 1, 11, 31));
  return { start, end, prevStart, prevEnd, key: `${y}` };
}

export interface EnvelopeComputed {
  allocated: number;        // dotation de la période courante
  carryIn: number;          // report du non-dépensé précédent (si carryOver activé)
  spentThisPeriod: number;  // dépenses validées affectées à l'enveloppe, période courante uniquement
  transferredOut: number;   // transferts sortants sur la période courante
  transferredIn: number;    // transferts entrants sur la période courante
  available: number;        // solde disponible dérivé (jamais de double comptage)
  consumptionPct: number | null; // % de consommation ; null si dotation nette ≤ 0
  status: 'OK' | 'WARNING' | 'EXCEEDED';
}

/**
 * Calcule l'état complet d'une enveloppe pour la période courante.
 * @param baseAmount   dotation par période (Envelope.amount)
 * @param carryOver    activer le report du non-dépensé de la période précédente
 * @param prevPeriodSpent dépense totale validée de la PERIODE PRÉCÉDENTE (pour le report)
 * @param spent        dépenses validées affectées à l'enveloppe dans la période courante
 * @param out/in       totaux des transferts d'enveloppe sur la période courante
 * @param prevPeriodActive l'enveloppe existait-elle au début de la période précédente ?
 *                         (false pour une enveloppe créée récemment → pas de report fantôme)
 */
export function computeEnvelope(
  baseAmount: number,
  carryOver: boolean,
  prevPeriodSpent: number,
  spent: number,
  transferredOut: number,
  transferredIn: number,
  prevPeriodActive = true,
): EnvelopeComputed {
  const allocated = round2(baseAmount);
  // Report uniquement si l'enveloppe était active la période précédente ET que carryOver est activé.
  const carryIn = carryOver && prevPeriodActive ? Math.max(0, round2(baseAmount - prevPeriodSpent)) : 0;

  // Solde disponible = dotation + report − dépenses − transferts sortants + transferts entrants.
  // Les dépenses sont l'unique source de consommation (transactions validées) : les enveloppes
  // ne dupliquent jamais leur comptabilisation (§K).
  const available = round2(allocated + carryIn - spent - transferredOut + transferredIn);

  // % calculé sur la dotation nette de la période (dotation + report) ; évite la division par zéro.
  const netBudget = round2(allocated + carryIn);
  const consumptionPct = netBudget > 0 ? Math.round((spent / netBudget) * 1000) / 10 : null;

  let status: EnvelopeComputed['status'] = 'OK';
  if (available < 0 || (consumptionPct !== null && consumptionPct >= 100)) status = 'EXCEEDED';
  else if (consumptionPct !== null && consumptionPct >= 80) status = 'WARNING';

  return { allocated, carryIn, spentThisPeriod: round2(spent), transferredOut: round2(transferredOut), transferredIn: round2(transferredIn), available, consumptionPct, status };
}

function round2(v: number): number { return Math.round(v * 100) / 100; }
