import { assertValidRupiah } from './money';
import type {
  Budget,
  Category,
  CategoryType,
  DebtRecord,
  RecurringFrequency,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionBookmark,
  TransactionType,
  Wallet,
  WalletType,
} from './types';

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;
const WALLET_TYPES: ReadonlySet<WalletType> = new Set(['cash', 'bank', 'ewallet']);
const CATEGORY_TYPES: ReadonlySet<CategoryType> = new Set(['expense', 'income', 'both']);
const TRANSACTION_TYPES: ReadonlySet<TransactionType> = new Set(['expense', 'income', 'transfer']);
const RECURRING_FREQUENCIES: ReadonlySet<RecurringFrequency> = new Set([
  'daily',
  'weekly',
  'monthly',
]);

const TX_TYPE_LABEL: Record<TransactionType, string> = {
  expense: 'Pengeluaran',
  income: 'Pemasukan',
  transfer: 'Transfer',
};

export interface BackupData {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring?: RecurringRule[];
  savingsGoals?: SavingsGoal[];
  bookmarks?: TransactionBookmark[];
  debts?: DebtRecord[];
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring: RecurringRule[];
  savingsGoals: SavingsGoal[];
  bookmarks: TransactionBookmark[];
  debts: DebtRecord[];
}

export function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const neutralized = FORMULA_TRIGGER.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
  walletsById: Map<string, Wallet>,
): string {
  const header = ['Tanggal', 'Jenis', 'Kategori', 'Dompet', 'Dompet Tujuan', 'Nominal', 'Catatan'];
  const rows = transactions.map((tx) => {
    const categoryName =
      tx.type === 'transfer'
        ? 'Transfer'
        : tx.categoryId
          ? (categoriesById.get(tx.categoryId)?.name ?? '')
          : '';
    const walletName = walletsById.get(tx.walletId)?.name ?? '';
    const toWalletName = tx.toWalletId ? (walletsById.get(tx.toWalletId)?.name ?? '') : '';

    return [
      sanitizeCsvCell(tx.date),
      sanitizeCsvCell(TX_TYPE_LABEL[tx.type]),
      sanitizeCsvCell(categoryName),
      sanitizeCsvCell(walletName),
      sanitizeCsvCell(toWalletName),
      sanitizeCsvCell(tx.amount),
      sanitizeCsvCell(tx.note),
    ].join(',');
  });

  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`;
}

export function serializeBackupJson(data: BackupData): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    wallets: data.wallets,
    categories: data.categories,
    transactions: data.transactions,
    budgets: data.budgets,
    recurring: data.recurring ?? [],
    savingsGoals: data.savingsGoals ?? [],
    bookmarks: data.bookmarks ?? [],
    debts: data.debts ?? [],
  };
  return JSON.stringify(payload, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Field ${field} tidak valid`);
  }
  return value;
}

function assertSafeTimestamp(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Timestamp ${field} tidak valid`);
  }
  return value;
}

function validateWallet(raw: unknown): Wallet {
  if (!isRecord(raw)) throw new Error('Data dompet tidak valid');
  const id = assertNonEmptyString(raw.id, 'wallet.id');
  const name = assertNonEmptyString(raw.name, 'wallet.name');
  if (typeof raw.type !== 'string' || !WALLET_TYPES.has(raw.type as WalletType)) {
    throw new Error('Jenis dompet tidak valid');
  }
  const initialBalance = assertValidRupiah(raw.initialBalance as number, { allowZero: true });
  const createdAt = assertSafeTimestamp(raw.createdAt, 'wallet.createdAt');
  return { id, name, type: raw.type as WalletType, initialBalance, createdAt };
}

function validateCategory(raw: unknown): Category {
  if (!isRecord(raw)) throw new Error('Data kategori tidak valid');
  const id = assertNonEmptyString(raw.id, 'category.id');
  const name = assertNonEmptyString(raw.name, 'category.name');
  const icon = typeof raw.icon === 'string' ? raw.icon : '';
  if (typeof raw.type !== 'string' || !CATEGORY_TYPES.has(raw.type as CategoryType)) {
    throw new Error('Jenis kategori tidak valid');
  }
  if (typeof raw.isDefault !== 'boolean' || typeof raw.isHidden !== 'boolean') {
    throw new Error('Status kategori tidak valid');
  }
  const createdAt = assertSafeTimestamp(raw.createdAt, 'category.createdAt');
  return {
    id,
    name,
    icon,
    type: raw.type as CategoryType,
    isDefault: raw.isDefault,
    isHidden: raw.isHidden,
    createdAt,
  };
}

function validateTransaction(raw: unknown): Transaction {
  if (!isRecord(raw)) throw new Error('Data transaksi tidak valid');
  const id = assertNonEmptyString(raw.id, 'transaction.id');
  if (typeof raw.type !== 'string' || !TRANSACTION_TYPES.has(raw.type as TransactionType)) {
    throw new Error('Jenis transaksi tidak valid');
  }
  const type = raw.type as TransactionType;
  const amount = assertValidRupiah(raw.amount as number, { allowZero: false });
  const walletId = assertNonEmptyString(raw.walletId, 'transaction.walletId');
  const categoryId = raw.categoryId === null ? null : assertNonEmptyString(raw.categoryId, 'transaction.categoryId');
  const toWalletId = raw.toWalletId === null ? null : assertNonEmptyString(raw.toWalletId, 'transaction.toWalletId');
  if (typeof raw.date !== 'string' || !DATE_REGEX.test(raw.date)) {
    throw new Error('Format tanggal transaksi tidak valid');
  }
  if (typeof raw.note !== 'string') {
    throw new Error('Catatan transaksi tidak valid');
  }
  const createdAt = assertSafeTimestamp(raw.createdAt, 'transaction.createdAt');
  return { id, type, amount, categoryId, walletId, toWalletId, date: raw.date, note: raw.note, createdAt };
}

function validateBudget(raw: unknown): Budget {
  if (!isRecord(raw)) throw new Error('Data anggaran tidak valid');
  const id = assertNonEmptyString(raw.id, 'budget.id');
  const categoryId = assertNonEmptyString(raw.categoryId, 'budget.categoryId');
  if (typeof raw.month !== 'string' || !MONTH_REGEX.test(raw.month)) {
    throw new Error('Format bulan anggaran tidak valid');
  }
  const limitAmount = assertValidRupiah(raw.limitAmount as number, { allowZero: false });
  return { id, categoryId, month: raw.month, limitAmount };
}

function validateRecurringRule(raw: unknown): RecurringRule {
  if (!isRecord(raw)) throw new Error('Data transaksi berulang tidak valid');
  const id = assertNonEmptyString(raw.id, 'recurring.id');
  const title = assertNonEmptyString(raw.title, 'recurring.title');
  if (raw.type !== 'expense' && raw.type !== 'income') {
    throw new Error('Jenis transaksi berulang tidak valid');
  }
  const amount = assertValidRupiah(raw.amount as number, { allowZero: false });
  const categoryId = assertNonEmptyString(raw.categoryId, 'recurring.categoryId');
  const walletId = assertNonEmptyString(raw.walletId, 'recurring.walletId');
  if (typeof raw.frequency !== 'string' || !RECURRING_FREQUENCIES.has(raw.frequency as RecurringFrequency)) {
    throw new Error('Frekuensi transaksi berulang tidak valid');
  }
  if (typeof raw.nextDate !== 'string' || !DATE_REGEX.test(raw.nextDate)) {
    throw new Error('Tanggal transaksi berulang tidak valid');
  }
  if (typeof raw.note !== 'string' || typeof raw.isActive !== 'boolean') {
    throw new Error('Status transaksi berulang tidak valid');
  }
  const createdAt = assertSafeTimestamp(raw.createdAt, 'recurring.createdAt');
  return {
    id,
    title,
    type: raw.type,
    amount,
    categoryId,
    walletId,
    frequency: raw.frequency as RecurringFrequency,
    nextDate: raw.nextDate,
    note: raw.note,
    isActive: raw.isActive,
    createdAt,
  };
}

function validateSavingsGoal(raw: unknown): SavingsGoal {
  if (!isRecord(raw)) throw new Error('Data tujuan tabungan tidak valid');
  const id = assertNonEmptyString(raw.id, 'savingsGoal.id');
  const name = assertNonEmptyString(raw.name, 'savingsGoal.name');
  const targetAmount = assertValidRupiah(raw.targetAmount as number, { allowZero: false });
  const currentAmount = assertValidRupiah(raw.currentAmount as number, { allowZero: true });
  if (typeof raw.targetDate !== 'string' || !DATE_REGEX.test(raw.targetDate)) {
    throw new Error('Tanggal target tabungan tidak valid');
  }
  const createdAt = assertSafeTimestamp(raw.createdAt, 'savingsGoal.createdAt');
  return { id, name, targetAmount, currentAmount, targetDate: raw.targetDate, createdAt };
}

export function parseBackupJson(rawText: string): BackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File backup bukan JSON yang valid');
  }

  if (!isRecord(parsed) || parsed.version !== 1) {
    throw new Error('Format atau versi backup tidak dikenali');
  }

  if (
    !Array.isArray(parsed.wallets) ||
    !Array.isArray(parsed.categories) ||
    !Array.isArray(parsed.transactions) ||
    !Array.isArray(parsed.budgets)
  ) {
    throw new Error('Struktur data backup tidak lengkap');
  }

  const wallets = parsed.wallets.map(validateWallet);
  const categories = parsed.categories.map(validateCategory);
  const transactions = parsed.transactions.map(validateTransaction);
  const budgets = parsed.budgets.map(validateBudget);
  const recurring = Array.isArray(parsed.recurring)
    ? parsed.recurring.map(validateRecurringRule)
    : [];
  const savingsGoals = Array.isArray(parsed.savingsGoals)
    ? parsed.savingsGoals.map(validateSavingsGoal)
    : [];
  const bookmarks = Array.isArray(parsed.bookmarks)
    ? (parsed.bookmarks as TransactionBookmark[])
    : [];
  const debts = Array.isArray(parsed.debts) ? (parsed.debts as DebtRecord[]) : [];

  if (wallets.length === 0) {
    throw new Error('Backup harus memiliki minimal 1 dompet');
  }

  const exportedAt =
    typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString();

  return {
    version: 1,
    exportedAt,
    wallets,
    categories,
    transactions,
    budgets,
    recurring,
    savingsGoals,
    bookmarks,
    debts,
  };
}
