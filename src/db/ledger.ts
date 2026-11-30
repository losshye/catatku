import {
  type BudgetProgress,
  computeBudgetProgress,
  computeTotalRemainingBudget,
} from '../domain/budget';
import { filterExpenseCategories } from '../domain/category';
import { getCycleMonthKey, getPreviousMonthKey } from '../domain/date';
import { type DayGroup, filterAndGroupTransactions, type HistoryFilter } from '../domain/history';
import { findDueRecurringRules } from '../domain/recurring';
import { computeMonthlySummary, type MonthlySummary } from '../domain/transaction';
import type {
  Budget,
  Category,
  DebtRecord,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionBookmark,
  Wallet,
} from '../domain/types';
import { computeAllWalletBalances } from '../domain/wallet';
import { type CatatkuDB, db } from './database';
import { getActiveVaultKey, readActiveVaultData, readPlaintextTables } from './vault';

export interface LedgerSnapshot {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savingsGoals: SavingsGoal[];
  bookmarks: TransactionBookmark[];
  debts: DebtRecord[];
  walletsById: Map<string, Wallet>;
  categoriesById: Map<string, Category>;
  balances: Map<string, number>;
  totalBalance: number;
}

export function sortTransactionsNewestFirst(transactions: Transaction[]): Transaction[] {
  return transactions.toSorted((a, b) =>
    b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt,
  );
}

export async function loadLedgerSnapshot(database: CatatkuDB = db): Promise<LedgerSnapshot> {
  const {
    wallets,
    categories,
    transactions: rawTransactions,
    budgets,
    recurring,
    savingsGoals,
    bookmarks,
    debts,
  } = getActiveVaultKey(database)
    ? await readActiveVaultData(database)
    : await readPlaintextTables(database);

  const transactions = sortTransactionsNewestFirst(rawTransactions);
  const walletsById = new Map(wallets.map((w) => [w.id, w]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const balances = computeAllWalletBalances(wallets, transactions);
  const totalBalance = wallets.reduce(
    (sum, w) => sum + (balances.get(w.id) ?? w.initialBalance),
    0,
  );

  return {
    wallets,
    categories,
    transactions,
    budgets,
    recurring,
    savingsGoals,
    bookmarks,
    debts,
    walletsById,
    categoriesById,
    balances,
    totalBalance,
  };
}

export interface HomeReadModel {
  currentMonth: string;
  summary: MonthlySummary;
  budgetProgress: BudgetProgress[];
  totalRemainingBudget: number;
  recentFive: Transaction[];
  dueRecurring: RecurringRule[];
}

export function deriveHomeReadModel(
  snapshot: LedgerSnapshot,
  today: string,
  cycleStartDay = 1,
): HomeReadModel {
  const currentMonth = getCycleMonthKey(today, cycleStartDay);
  const summary = computeMonthlySummary(snapshot.transactions, currentMonth, today, cycleStartDay);
  const monthBudgets = snapshot.budgets.filter((b) => b.month === currentMonth);
  const budgetProgress = monthBudgets.map((b) =>
    computeBudgetProgress(b, snapshot.transactions, cycleStartDay),
  );
  const totalRemainingBudget = computeTotalRemainingBudget(budgetProgress);
  const recentFive = snapshot.transactions.slice(0, 5);
  const dueRecurring = findDueRecurringRules(snapshot.recurring, today);

  return {
    currentMonth,
    summary,
    budgetProgress,
    totalRemainingBudget,
    recentFive,
    dueRecurring,
  };
}

export interface BudgetReadModel {
  progressList: BudgetProgress[];
  hasPreviousMonthBudgets: boolean;
  expenseCategories: Category[];
}

export function deriveBudgetReadModel(
  snapshot: LedgerSnapshot,
  month: string,
  cycleStartDay = 1,
): BudgetReadModel {
  const prevMonth = getPreviousMonthKey(month);
  const monthBudgets = snapshot.budgets.filter((b) => b.month === month);
  const hasPreviousMonthBudgets = snapshot.budgets.some((b) => b.month === prevMonth);
  const progressList = monthBudgets.map((b) =>
    computeBudgetProgress(b, snapshot.transactions, cycleStartDay),
  );
  const expenseCategories = filterExpenseCategories(snapshot.categories);

  return {
    progressList,
    hasPreviousMonthBudgets,
    expenseCategories,
  };
}

export function deriveHistoryGroups(
  snapshot: LedgerSnapshot,
  filter: HistoryFilter,
): DayGroup[] {
  return filterAndGroupTransactions(snapshot.transactions, filter, snapshot.categoriesById);
}
