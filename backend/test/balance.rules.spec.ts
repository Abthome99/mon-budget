// Tests unitaires - calcul des soldes (11.1 : REC-04 Critique).
import { computeAccountBalance } from '../src/finance/balance.rules';
import { TransactionType } from '@prisma/client';

describe('computeAccountBalance', () => {
  const ACC = 'a1';
  const OTHER = 'a2';

  test('solde initial seul quand aucune transaction', () => {
    const r = computeAccountBalance(100, [], ACC);
    expect(r.balance).toBe(100);
  });

  test('un revenu augmente le solde (RG-002)', () => {
    const r = computeAccountBalance(100, [{ type: TransactionType.INCOME, amount: 50, accountId: ACC }], ACC);
    expect(r.balance).toBe(150);
    expect(r.income).toBe(50);
  });

  test('une dépense diminue le solde (RG-003)', () => {
    const r = computeAccountBalance(100, [{ type: TransactionType.EXPENSE, amount: 85.5, accountId: ACC }], ACC);
    expect(r.balance).toBe(14.5);
  });

  test('un transfert sort diminue le compte source (RG-004)', () => {
    const r = computeAccountBalance(200, [{ type: TransactionType.TRANSFER, amount: 60, accountId: ACC, destinationAccountId: OTHER }], ACC);
    expect(r.balance).toBe(140);
    expect(r.transferOut).toBe(60);
  });

  test('un transfert entrant augmente le compte destination', () => {
    const r = computeAccountBalance(200, [{ type: TransactionType.TRANSFER, amount: 60, accountId: OTHER, destinationAccountId: ACC }], ACC);
    expect(r.balance).toBe(260);
    expect(r.transferIn).toBe(60);
  });

  test('un transfert ne crée pas de patrimoine : solde global inchangé', () => {
    const rows = [{ type: TransactionType.TRANSFER, amount: 60, accountId: ACC, destinationAccountId: OTHER }];
    const src = computeAccountBalance(200, rows, ACC).balance;
    const dst = computeAccountBalance(100, rows, OTHER).balance;
    expect(src + dst).toBe(300); // 200 + 100 conservés
  });

  test('mélangé : revenus, dépenses et transferts', () => {
    const r = computeAccountBalance(
      100,
      [
        { type: TransactionType.INCOME, amount: 2500, accountId: ACC },   // salaire
        { type: TransactionType.EXPENSE, amount: 85.5, accountId: ACC },  // courses
        { type: TransactionType.TRANSFER, amount: 300, accountId: ACC, destinationAccountId: OTHER },
        { type: TransactionType.TRANSFER, amount: 45, accountId: OTHER, destinationAccountId: ACC }, // remboursement transféré
      ],
      ACC,
    );
    // 100 + 2500 - 85.5 - 300 (sortant) + 45 (entrant) = 2259.5
    expect(r.balance).toBe(2259.5);
  });
});
