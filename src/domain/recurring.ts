import { assertValidRupiah } from './money';
import type { RecurringFrequency, RecurringRule } from './types';

const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const RECURRING_FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
};

export interface RecurringInput {
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  walletId: string;
  frequency: RecurringFrequency;
  nextDate: string;
  note?: string;
}

function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = DATE_REGEX.exec(dateStr);
  if (!match) {
    throw new Error(`Format tanggal tidak valid: ${dateStr}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function formatDateParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function advanceNextDate(dateStr: string, frequency: RecurringFrequency): string {
  const { year, month, day } = parseDateParts(dateStr);

  if (frequency === 'daily' || frequency === 'weekly') {
    const delta = frequency === 'daily' ? 1 : 7;
    const d = new Date(year, month - 1, day + delta);
    return formatDateParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const clampedDay = Math.min(day, daysInMonth(nextYear, nextMonth));
  return formatDateParts(nextYear, nextMonth, clampedDay);
}

export function findDueRecurringRules(rules: RecurringRule[], today: string): RecurringRule[] {
  return rules
    .filter((r) => r.isActive && r.nextDate <= today)
    .toSorted((a, b) => a.nextDate.localeCompare(b.nextDate));
}

export function validateRecurringInput(input: RecurringInput): RecurringInput & { note: string } {
  const title = input.title.trim();
  if (title.length === 0 || title.length > 60) {
    throw new Error('Nama transaksi berulang harus 1–60 karakter');
  }
  if (input.type !== 'expense' && input.type !== 'income') {
    throw new Error('Jenis transaksi berulang harus pengeluaran atau pemasukan');
  }
  const amount = assertValidRupiah(input.amount, { allowZero: false });
  if (!input.categoryId.trim()) {
    throw new Error('Kategori wajib dipilih');
  }
  if (!input.walletId.trim()) {
    throw new Error('Dompet wajib dipilih');
  }
  parseDateParts(input.nextDate);
  const note = (input.note ?? '').trim().slice(0, 120);

  return {
    title,
    type: input.type,
    amount,
    categoryId: input.categoryId,
    walletId: input.walletId,
    frequency: input.frequency,
    nextDate: input.nextDate,
    note,
  };
}
