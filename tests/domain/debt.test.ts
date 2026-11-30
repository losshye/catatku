import { describe, expect, it } from 'vitest';
import { computeDebtSummary, validateDebtInput } from '../../src/domain/debt';
import type { DebtRecord } from '../../src/domain/types';

describe('Feature 4 — debt & patungan domain logic', () => {
  it('validates debt inputs and rejects invalid amounts or empty names', () => {
    expect(
      validateDebtInput({
        personName: '  Maya  ',
        direction: 'lent',
        totalAmount: 150_000,
        dueDate: '2026-12-05',
        note: 'Patungan makan',
      }),
    ).toEqual({
      personName: 'Maya',
      direction: 'lent',
      totalAmount: 150_000,
      dueDate: '2026-12-05',
      note: 'Patungan makan',
    });

    expect(() =>
      validateDebtInput({
        personName: '',
        direction: 'borrowed',
        totalAmount: 50_000,
      }),
    ).toThrow();

    expect(() =>
      validateDebtInput({
        personName: 'Budi',
        direction: 'borrowed',
        totalAmount: 0,
      }),
    ).toThrow();
  });

  it('computes total remaining lent (piutang) and borrowed (hutang)', () => {
    const debts: DebtRecord[] = [
      {
        id: 'd-1',
        personName: 'Maya',
        direction: 'lent',
        totalAmount: 200_000,
        paidAmount: 50_000,
        dueDate: null,
        note: 'Patungan',
        createdAt: 1,
      },
      {
        id: 'd-2',
        personName: 'Rina',
        direction: 'borrowed',
        totalAmount: 100_000,
        paidAmount: 100_000,
        dueDate: null,
        note: 'Lunas',
        createdAt: 2,
      },
      {
        id: 'd-3',
        personName: 'Dedi',
        direction: 'borrowed',
        totalAmount: 300_000,
        paidAmount: 100_000,
        dueDate: null,
        note: 'Cicilan',
        createdAt: 3,
      },
    ];

    expect(computeDebtSummary(debts)).toEqual({
      totalLentRemaining: 150_000,
      totalBorrowedRemaining: 200_000,
      activeCount: 2,
    });
  });
});
