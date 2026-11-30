import type { Category, Transaction } from './types';

export interface HistoryFilter {
  query?: string;
  startDate?: string;
  endDate?: string;
  categoryId?: string;
  walletId?: string;
}

export interface DayGroup {
  date: string;
  totalExpense: number;
  totalIncome: number;
  items: Transaction[];
}

export function filterAndGroupTransactions(
  transactions: Transaction[],
  filter: HistoryFilter,
  categoriesById: Map<string, Category>,
): DayGroup[] {
  const query = filter.query?.trim().toLowerCase() ?? '';

  const filtered = transactions.filter((tx) => {
    if (filter.startDate && tx.date < filter.startDate) return false;
    if (filter.endDate && tx.date > filter.endDate) return false;
    if (
      filter.categoryId &&
      tx.categoryId !== filter.categoryId &&
      !tx.splits?.some((s) => s.categoryId === filter.categoryId)
    ) {
      return false;
    }
    if (
      filter.walletId &&
      tx.walletId !== filter.walletId &&
      tx.toWalletId !== filter.walletId
    ) {
      return false;
    }

    if (query) {
      const catNames = tx.splits?.length
        ? tx.splits.map((s) => categoriesById.get(s.categoryId)?.name ?? '').join(' ')
        : tx.categoryId
          ? (categoriesById.get(tx.categoryId)?.name ?? '')
          : 'transfer';
      const haystack = `${tx.note} ${catNames}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = filtered.toSorted((a, b) =>
    b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt,
  );

  const groupsMap = new Map<string, DayGroup>();

  for (const tx of sorted) {
    let group = groupsMap.get(tx.date);
    if (!group) {
      group = {
        date: tx.date,
        totalExpense: 0,
        totalIncome: 0,
        items: [],
      };
      groupsMap.set(tx.date, group);
    }

    group.items.push(tx);
    if (tx.type === 'expense') {
      group.totalExpense += tx.amount;
    } else if (tx.type === 'income') {
      group.totalIncome += tx.amount;
    }
  }

  return Array.from(groupsMap.values());
}
