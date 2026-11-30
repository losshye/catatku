import { assertValidRupiah } from './money';
import type { Category, CategoryType, Transaction, Wallet, WalletType } from './types';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const WALLET_TYPES: ReadonlySet<WalletType> = new Set(['cash', 'bank', 'ewallet']);
const CATEGORY_TYPES: ReadonlySet<CategoryType> = new Set(['expense', 'income', 'both']);

export interface SharedWalletPack {
  kind: 'catatku-shared-wallet';
  version: 1;
  sharedBy: string;
  exportedAt: string;
  wallet: Wallet;
  categories: Category[];
  transactions: Transaction[];
}

export interface SharedWalletPackInput {
  sharedBy: string;
  wallet: Wallet;
  categories: Category[];
  transactions: Transaction[];
}

export function serializeSharedWalletPack(input: SharedWalletPackInput): string {
  const walletTransactions = input.transactions.filter(
    (tx) => tx.walletId === input.wallet.id && tx.type !== 'transfer',
  );
  const usedCategoryIds = new Set(
    walletTransactions.map((tx) => tx.categoryId).filter((id): id is string => Boolean(id)),
  );
  const usedCategories = input.categories.filter((c) => usedCategoryIds.has(c.id));

  const payload: SharedWalletPack = {
    kind: 'catatku-shared-wallet',
    version: 1,
    sharedBy: input.sharedBy.trim().slice(0, 40) || 'Pengguna Catatku',
    exportedAt: new Date().toISOString(),
    wallet: input.wallet,
    categories: usedCategories,
    transactions: walletTransactions,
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

export function parseSharedWalletPack(rawText: string): SharedWalletPack {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File paket berbagi bukan JSON yang valid');
  }

  if (
    !isRecord(parsed) ||
    parsed.kind !== 'catatku-shared-wallet' ||
    parsed.version !== 1
  ) {
    throw new Error('File bukan paket Catatan Bersama Catatku yang valid');
  }

  if (!isRecord(parsed.wallet)) {
    throw new Error('Data dompet berbagi tidak valid');
  }

  const wallet: Wallet = {
    id: assertNonEmptyString(parsed.wallet.id, 'wallet.id'),
    name: assertNonEmptyString(parsed.wallet.name, 'wallet.name'),
    type:
      typeof parsed.wallet.type === 'string' && WALLET_TYPES.has(parsed.wallet.type as WalletType)
        ? (parsed.wallet.type as WalletType)
        : (() => {
            throw new Error('Jenis dompet tidak valid');
          })(),
    initialBalance: assertValidRupiah(parsed.wallet.initialBalance as number, { allowZero: true }),
    createdAt: assertSafeTimestamp(parsed.wallet.createdAt, 'wallet.createdAt'),
  };

  if (!Array.isArray(parsed.categories) || !Array.isArray(parsed.transactions)) {
    throw new Error('Struktur paket berbagi tidak lengkap');
  }

  const categories: Category[] = parsed.categories.map((raw) => {
    if (!isRecord(raw)) throw new Error('Data kategori berbagi tidak valid');
    if (typeof raw.type !== 'string' || !CATEGORY_TYPES.has(raw.type as CategoryType)) {
      throw new Error('Jenis kategori tidak valid');
    }
    if (typeof raw.isDefault !== 'boolean' || typeof raw.isHidden !== 'boolean') {
      throw new Error('Status kategori tidak valid');
    }
    return {
      id: assertNonEmptyString(raw.id, 'category.id'),
      name: assertNonEmptyString(raw.name, 'category.name'),
      icon: typeof raw.icon === 'string' ? raw.icon : '📌',
      type: raw.type as CategoryType,
      isDefault: raw.isDefault,
      isHidden: raw.isHidden,
      createdAt: assertSafeTimestamp(raw.createdAt, 'category.createdAt'),
    };
  });

  const transactions: Transaction[] = parsed.transactions.map((raw) => {
    if (!isRecord(raw)) throw new Error('Data transaksi berbagi tidak valid');
    if (raw.type !== 'expense' && raw.type !== 'income') {
      throw new Error('Paket berbagi hanya menerima pemasukan dan pengeluaran');
    }
    const amount = assertValidRupiah(raw.amount as number, { allowZero: false });
    if (typeof raw.date !== 'string' || !DATE_REGEX.test(raw.date)) {
      throw new Error('Format tanggal transaksi berbagi tidak valid');
    }
    if (typeof raw.note !== 'string') {
      throw new Error('Catatan transaksi berbagi tidak valid');
    }
    return {
      id: assertNonEmptyString(raw.id, 'transaction.id'),
      type: raw.type,
      amount,
      categoryId:
        raw.categoryId === null ? null : assertNonEmptyString(raw.categoryId, 'transaction.categoryId'),
      walletId: wallet.id,
      toWalletId: null,
      date: raw.date,
      note: raw.note,
      createdAt: assertSafeTimestamp(raw.createdAt, 'transaction.createdAt'),
    };
  });

  return {
    kind: 'catatku-shared-wallet',
    version: 1,
    sharedBy:
      typeof parsed.sharedBy === 'string' && parsed.sharedBy.trim()
        ? parsed.sharedBy.trim().slice(0, 40)
        : 'Pengguna Catatku',
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    wallet,
    categories,
    transactions,
  };
}
