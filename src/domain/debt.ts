import { assertValidRupiah } from './money';
import type { DebtDirection, DebtRecord } from './types';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export interface DebtInput {
  personName: string;
  direction: DebtDirection;
  totalAmount: number;
  dueDate?: string | null;
  note?: string;
}

export interface DebtSummary {
  totalLentRemaining: number;
  totalBorrowedRemaining: number;
  activeCount: number;
}

export function validateDebtInput(input: DebtInput): {
  personName: string;
  direction: DebtDirection;
  totalAmount: number;
  dueDate: string | null;
  note: string;
} {
  const personName = input.personName.trim();
  if (personName.length === 0 || personName.length > 60) {
    throw new Error('Nama orang/pihak harus 1–60 karakter.');
  }
  if (input.direction !== 'lent' && input.direction !== 'borrowed') {
    throw new Error('Jenis catatan harus piutang atau hutang.');
  }
  const totalAmount = assertValidRupiah(input.totalAmount, { allowZero: false });
  const dueDate = input.dueDate?.trim() ? input.dueDate.trim() : null;
  if (dueDate && !DATE_REGEX.test(dueDate)) {
    throw new Error('Format tanggal jatuh tempo tidak valid.');
  }
  const note = (input.note ?? '').trim().slice(0, 120);

  return {
    personName,
    direction: input.direction,
    totalAmount,
    dueDate,
    note,
  };
}

export function computeDebtSummary(debts: DebtRecord[]): DebtSummary {
  let totalLentRemaining = 0;
  let totalBorrowedRemaining = 0;
  let activeCount = 0;

  for (const debt of debts) {
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    if (remaining > 0) {
      activeCount += 1;
      if (debt.direction === 'lent') {
        totalLentRemaining += remaining;
      } else {
        totalBorrowedRemaining += remaining;
      }
    }
  }

  return { totalLentRemaining, totalBorrowedRemaining, activeCount };
}
