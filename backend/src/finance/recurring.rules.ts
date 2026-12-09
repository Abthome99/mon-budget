// Règles de récurrence (16.1 Firefly III) — logique PURE, testable sans base de données.
// Ancrage des échéances sur la date de création du plan (startDate) : les clamps en fin de mois
// n'entraînent JAMAIS de dérive des échéances suivantes (règle Firefly III).
import { RecurringFrequency } from "@prisma/client";

const DAY_MS = 86_400_000;
const STEP_MONTHS: Record<RecurringFrequency, number> = {
  DAILY: 0,       // géré en jours (offset i)
  WEEKLY: 0,      // géré en jours (offset 7i)
  MONTHLY: 1,
  QUARTERLY: 3,
  HALF_YEARLY: 6,
  YEARLY: 12,
};

export function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function parseISO(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`); // midi UTC : aucun décalage de fuseau sur les dates civiles
}

// Ajoute des mois en conservant le jour d'ancrage ; clamp au dernier jour du mois cible si besoin.
// Ex. 2026-01-31 + 1 mois => 2026-02-28 ; + 12 mois => 2027-01-31 (pas de dérive).
function addMonthsClamped(date: Date, months: number): Date {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(date.getUTCDate(), lastDay);
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), day));
}

/** Échéance indexée i à partir de l'ancre (i=0 => startDate lui-même). */
function occurrenceAtAnchor(start: Date, frequency: RecurringFrequency, i: number): string {
  if (frequency === "DAILY") return toISODate(new Date(start.getTime() + i * DAY_MS));
  if (frequency === "WEEKLY") return toISODate(new Date(start.getTime() + 7 * i * DAY_MS));
  return toISODate(addMonthsClamped(start, STEP_MONTHS[frequency] * i));
}

/** Prochaine échéance STRICTEMENT après la date donnée. */
export function nextOccurrence(dateISO: string, frequency: RecurringFrequency): string | null {
  const start = parseISO(dateISO);
  let i = 1;
  // Avance par pas fixes selon la fréquence (borné pour éviter les boucles).
  for (; i < 4000; i++) {
    const iso = occurrenceAtAnchor(start, frequency, i);
    if (iso > dateISO) return iso;
  }
  return null; // théoriquement inatteignable (fréquences croissantes)
}

/**
 * Liste des échéances à générer : toutes les occurrences indexées <= todayISO,
 * bornées par endISO si fourni. L'ancre reste startDate : clamp inclus sans dérive.
 */
export function listOccurrences(
  startISO: string,
  frequency: RecurringFrequency,
  todayISO: string,
  endISO?: string | null,
): string[] {
  const start = parseISO(startISO);
  const occurrences: string[] = [];
  for (let i = 0; i < 500; i++) { // garde-fou anti-boucle : 500 échéances max
    const iso = occurrenceAtAnchor(start, frequency, i);
    if (iso > todayISO) break;
    if (endISO && iso > endISO) break;
    occurrences.push(iso);
  }
  return occurrences;
}

/** Prochaine échéance à afficher : startDate si déjà future, sinon la première > aujourd'hui. */
export function upcomingNext(fromISO: string | null, frequency: RecurringFrequency, todayISO: string): string | null {
  if (!fromISO) return null;
  if (fromISO > todayISO) return fromISO; // échéance planifiée encore à venir
  let cursor = fromISO;
  for (let i = 0; i < 4000; i++) {
    const next = nextOccurrence(cursor, frequency);
    if (!next) return null;
    if (next > todayISO) return next;
    cursor = next;
  }
  return null;
}
