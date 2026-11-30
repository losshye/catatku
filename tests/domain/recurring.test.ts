import { describe, expect, it } from 'vitest';
import { advanceNextDate, findDueRecurringRules } from '../../src/domain/recurring';
import type { RecurringRule } from '../../src/domain/types';

describe('F8 — advanceNextDate & findDueRecurringRules', () => {
  it('advances daily, weekly, and monthly dates with month-end and leap-year clamping', () => {
    expect(advanceNextDate('2026-04-30', 'daily')).toBe('2026-05-01');
    expect(advanceNextDate('2026-04-28', 'weekly')).toBe('2026-05-05');
    expect(advanceNextDate('2026-01-31', 'monthly')).toBe('2026-02-28');
    expect(advanceNextDate('2028-01-31', 'monthly')).toBe('2028-02-29');
    expect(advanceNextDate('2026-12-15', 'monthly')).toBe('2027-01-15');
  });

  it('returns only active recurring rules due on or before today sorted by nextDate', () => {
    const rules: RecurringRule[] = [
      {
        id: 'r-future',
        title: 'Internet',
        type: 'expense',
        amount: 350000,
        categoryId: 'cat-tagihan',
        walletId: 'wallet-tunai',
        frequency: 'monthly',
        nextDate: '2026-04-20',
        note: '',
        isActive: true,
        createdAt: 1,
      },
      {
        id: 'r-today',
        title: 'Kos',
        type: 'expense',
        amount: 1500000,
        categoryId: 'cat-tagihan',
        walletId: 'wallet-tunai',
        frequency: 'monthly',
        nextDate: '2026-04-15',
        note: '',
        isActive: true,
        createdAt: 2,
      },
      {
        id: 'r-overdue',
        title: 'Gaji',
        type: 'income',
        amount: 6000000,
        categoryId: 'cat-gaji',
        walletId: 'wallet-tunai',
        frequency: 'monthly',
        nextDate: '2026-04-10',
        note: '',
        isActive: true,
        createdAt: 3,
      },
      {
        id: 'r-inactive',
        title: 'Nonaktif',
        type: 'expense',
        amount: 50000,
        categoryId: 'cat-tagihan',
        walletId: 'wallet-tunai',
        frequency: 'monthly',
        nextDate: '2026-04-01',
        note: '',
        isActive: false,
        createdAt: 4,
      },
    ];

    const due = findDueRecurringRules(rules, '2026-04-15');
    expect(due.map((r) => r.id)).toEqual(['r-overdue', 'r-today']);
  });
});
