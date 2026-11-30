import { filterCategoriesForTransaction } from './category';
import { getCycleMonthKey } from './date';
import { assertValidRupiah } from './money';
import type { Category, Transaction, TransactionSplit, TransactionType } from './types';

export interface NewTransactionInput {
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  walletId: string;
  toWalletId: string | null;
  date: string;
  note: string;
  splits?: TransactionSplit[];
}

export function validateTransactionInput(input: NewTransactionInput): NewTransactionInput {
  const amount = assertValidRupiah(input.amount);
  const walletId = input.walletId.trim();
  if (!walletId) {
    throw new Error('Dompet wajib dipilih.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Format tanggal tidak valid.');
  }

  if (input.type === 'transfer') {
    const toWalletId = input.toWalletId?.trim() ?? '';
    if (!toWalletId) {
      throw new Error('Dompet tujuan wajib dipilih untuk transfer.');
    }
    if (toWalletId === walletId) {
      throw new Error('Dompet asal dan tujuan tidak boleh sama.');
    }
    return {
      ...input,
      amount,
      walletId,
      toWalletId,
      categoryId: null,
      note: input.note.trim(),
    };
  }

  const categoryId = input.categoryId?.trim() ?? '';
  if (!categoryId) {
    throw new Error('Kategori wajib dipilih.');
  }

  let validatedSplits: TransactionSplit[] | undefined;
  if (input.splits && input.splits.length > 0) {
    let splitSum = 0;
    validatedSplits = input.splits.map((s) => {
      const sCat = s.categoryId.trim();
      if (!sCat) throw new Error('Kategori pada setiap bagian split wajib dipilih.');
      const sAmt = assertValidRupiah(s.amount, { allowZero: false });
      splitSum += sAmt;
      return { categoryId: sCat, amount: sAmt };
    });
    if (splitSum !== amount) {
      throw new Error('Total pembagian kategori harus sama dengan nominal transaksi.');
    }
  }

  return {
    ...input,
    amount,
    walletId,
    toWalletId: null,
    categoryId,
    note: input.note.trim(),
    ...(validatedSplits ? { splits: validatedSplits } : {}),
  };
}

export function rankFavoriteCategories(
  categories: Category[],
  transactions: Transaction[],
  txType: 'expense' | 'income',
): Category[] {
  const eligible = filterCategoriesForTransaction(categories, txType);
  const usageCount = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type === txType && tx.categoryId) {
      usageCount.set(tx.categoryId, (usageCount.get(tx.categoryId) ?? 0) + 1);
    }
  }

  return eligible.toSorted((a, b) => {
    const diff = (usageCount.get(b.id) ?? 0) - (usageCount.get(a.id) ?? 0);
    if (diff !== 0) return diff;
    return a.createdAt - b.createdAt;
  });
}

export interface MonthlySummary {
  totalIncome: number;
  totalExpense: number;
  todayExpense: number;
}

export function computeMonthlySummary(
  transactions: Transaction[],
  month: string,
  today: string,
  cycleStartDay = 1,
): MonthlySummary {
  let totalIncome = 0;
  let totalExpense = 0;
  let todayExpense = 0;

  for (const tx of transactions) {
    if (tx.type === 'transfer') continue;

    if (getCycleMonthKey(tx.date, cycleStartDay) === month) {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else if (tx.type === 'expense') {
        totalExpense += tx.amount;
      }
    }

    if (tx.type === 'expense' && tx.date === today) {
      todayExpense += tx.amount;
    }
  }

  return { totalIncome, totalExpense, todayExpense };
}
