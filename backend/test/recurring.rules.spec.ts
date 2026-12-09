// Tests unitaires — récurrents (16.1 Firefly III) : calcul des échéances, clamp fin de mois,
// absence de dérive du jour d'ancrage, bornes endDate, garde-fou anti-boucle. Logique pure.
import { listOccurrences, nextOccurrence, upcomingNext } from "../src/finance/recurring.rules";

describe("nextOccurrence", () => {
  test("quotidien : +1 jour", () => {
    expect(nextOccurrence("2026-12-09", "DAILY")).toBe("2026-12-10");
    expect(nextOccurrence("2026-12-31", "DAILY")).toBe("2027-01-01");
  });

  test("hebdomadaire : +7 jours", () => {
    expect(nextOccurrence("2026-12-09", "WEEKLY")).toBe("2026-12-16");
    expect(nextOccurrence("2028-12-25", "WEEKLY")).toBe("2029-01-01"); // transit année bissextile
  });

  test("mensuel : +1 mois en conservant le jour", () => {
    expect(nextOccurrence("2026-12-09", "MONTHLY")).toBe("2027-01-09");
    expect(nextOccurrence("2026-02-15", "MONTHLY")).toBe("2026-03-15");
  });

  test("mensuel : clamp en fin de mois (règle Firefly III)", () => {
    expect(nextOccurrence("2026-01-31", "MONTHLY")).toBe("2026-02-28"); // non bissextile
    expect(nextOccurrence("2024-01-31", "MONTHLY")).toBe("2024-02-29"); // bissextile
    expect(nextOccurrence("2026-05-30", "MONTHLY")).toBe("2026-06-30");
  });

  test("annuel : +12 mois, clamp février", () => {
    expect(nextOccurrence("2024-02-29", "YEARLY")).toBe("2025-02-28"); // pas de dérive vers 03-01
    expect(nextOccurrence("2026-07-15", "YEARLY")).toBe("2027-07-15");
  });

  test("trimestriel et semestriel", () => {
    expect(nextOccurrence("2026-01-31", "QUARTERLY")).toBe("2026-04-30"); // clamp du 31e en avril
    expect(nextOccurrence("2026-08-31", "HALF_YEARLY")).toBe("2027-02-28");
  });
});

describe("listOccurrences", () => {
  test("mensuel : toutes les échéances jusqu'à aujourd'hui incluses", () => {
    const occ = listOccurrences("2026-09-01", "MONTHLY", "2026-12-09");
    expect(occ).toEqual(["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]);
  });

  test("pas de dérive du jour d'ancrage : 31 du mois chaque fois (clamp inclus)", () => {
    const occ = listOccurrences("2026-01-31", "MONTHLY", "2026-04-30");
    // Le clamp du 28/29 février ne décale PAS les mois suivants : on revient toujours au jour 31.
    expect(occ).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
  });

  test("borné par endDate : la future échéance n'est pas incluse", () => {
    const occ = listOccurrences("2026-11-01", "MONTHLY", "2027-06-01", "2026-12-31");
    expect(occ).toEqual(["2026-11-01", "2026-12-01"]);
  });

  test("startDate futur : aucune échéance générée", () => {
    const occ = listOccurrences("2027-01-01", "MONTHLY", "2026-12-09");
    expect(occ).toEqual([]);
  });

  test("garde-fou : max 500 occurrences par règle", () => {
    const occ = listOccurrences("1990-01-01", "DAILY", "2026-12-09");
    expect(occ.length).toBe(500);
  });

  test("annuel sur une longue période : bornage endDate correct", () => {
    const occ = listOccurrences("2016-02-29", "YEARLY", "2026-12-09", "2026-03-01");
    // 11 échéances (2016→2026), chaque 29 février tombant en non-bissextile clamped au 28.
    expect(occ).toEqual(["2016-02-29", "2017-02-28", "2018-02-28", "2019-02-28", "2020-02-29", "2021-02-28", "2022-02-28", "2023-02-28", "2024-02-29", "2025-02-28", "2026-02-28"]);
  });
});

describe("upcomingNext", () => {
  test("échéance passée : première échéance strictement future", () => {
    expect(upcomingNext("2026-12-01", "MONTHLY", "2026-12-09")).toBe("2027-01-01");
  });

  test("échéance déjà future : retournée telle quelle (pas de décalage)", () => {
    expect(upcomingNext("2027-03-15", "MONTHLY", "2026-12-09")).toBe("2027-03-15");
  });

  test("null si aucune base de date", () => {
    expect(upcomingNext(null, "MONTHLY", "2026-12-09")).toBeNull();
  });
});
