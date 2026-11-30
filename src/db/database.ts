import Dexie, { type Table } from 'dexie';
import type {
  Budget,
  Category,
  DebtRecord,
  RecurringRule,
  SavingsGoal,
  SecurityEntry,
  Transaction,
  TransactionBookmark,
  Wallet,
} from '../domain/types';

export const DEFAULT_CATEGORY_SEED: ReadonlyArray<Omit<Category, 'createdAt'>> = [
  { id: 'cat-makan', name: 'Makan', icon: '🍽️', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-transportasi', name: 'Transportasi', icon: '🚌', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-belanja', name: 'Belanja', icon: '🛍️', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-tagihan', name: 'Tagihan', icon: '🧾', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-hiburan', name: 'Hiburan', icon: '🎬', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-kesehatan', name: 'Kesehatan', icon: '🩺', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-pendidikan', name: 'Pendidikan', icon: '📚', type: 'expense', isDefault: true, isHidden: false },
  { id: 'cat-gaji', name: 'Gaji', icon: '💼', type: 'income', isDefault: true, isHidden: false },
  { id: 'cat-lainnya', name: 'Lainnya', icon: '📌', type: 'both', isDefault: true, isHidden: false },
];

export const DEFAULT_WALLET_ID = 'wallet-tunai';

export class CatatkuDB extends Dexie {
  wallets!: Table<Wallet, string>;
  categories!: Table<Category, string>;
  transactions!: Table<Transaction, string>;
  budgets!: Table<Budget, string>;
  recurring!: Table<RecurringRule, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  security!: Table<SecurityEntry, string>;
  bookmarks!: Table<TransactionBookmark, string>;
  debts!: Table<DebtRecord, string>;

  constructor(name = 'catatku-db') {
    super(name);
    this.version(1).stores({
      wallets: 'id, type, createdAt',
      categories: 'id, type, isHidden, createdAt',
      transactions: 'id, type, categoryId, walletId, toWalletId, date, createdAt',
      budgets: 'id, &[categoryId+month], month, categoryId',
    });
    this.version(2).stores({
      wallets: 'id, type, createdAt',
      categories: 'id, type, isHidden, createdAt',
      transactions: 'id, type, categoryId, walletId, toWalletId, date, createdAt',
      budgets: 'id, &[categoryId+month], month, categoryId',
      recurring: 'id, nextDate, isActive, createdAt',
    });
    this.version(3).stores({
      wallets: 'id, type, createdAt',
      categories: 'id, type, isHidden, createdAt',
      transactions: 'id, type, categoryId, walletId, toWalletId, date, createdAt',
      budgets: 'id, &[categoryId+month], month, categoryId',
      recurring: 'id, nextDate, isActive, createdAt',
      savingsGoals: 'id, targetDate, createdAt',
    });
    this.version(4).stores({
      wallets: 'id, type, createdAt',
      categories: 'id, type, isHidden, createdAt',
      transactions: 'id, type, categoryId, walletId, toWalletId, date, createdAt',
      budgets: 'id, &[categoryId+month], month, categoryId',
      recurring: 'id, nextDate, isActive, createdAt',
      savingsGoals: 'id, targetDate, createdAt',
      security: 'id',
    });
    this.version(5).stores({
      wallets: 'id, type, createdAt',
      categories: 'id, type, isHidden, createdAt',
      transactions: 'id, type, categoryId, walletId, toWalletId, date, createdAt',
      budgets: 'id, &[categoryId+month], month, categoryId',
      recurring: 'id, nextDate, isActive, createdAt',
      savingsGoals: 'id, targetDate, createdAt',
      security: 'id',
      bookmarks: 'id, createdAt',
      debts: 'id, direction, createdAt',
    });
  }
}

export const db = new CatatkuDB();

export async function seedInitialData(database: CatatkuDB = db): Promise<void> {
  const encryptedVault = await database.security.get('vault');
  if (encryptedVault) {
    return;
  }

  await database.transaction('rw', database.wallets, database.categories, async () => {
    const walletCount = await database.wallets.count();
    if (walletCount === 0) {
      await database.wallets.put({
        id: DEFAULT_WALLET_ID,
        name: 'Tunai',
        type: 'cash',
        initialBalance: 0,
        createdAt: Date.now(),
      });
    }

    const categoryCount = await database.categories.count();
    if (categoryCount === 0) {
      const baseTime = Date.now();
      await database.categories.bulkPut(
        DEFAULT_CATEGORY_SEED.map((cat, idx) => ({
          ...cat,
          createdAt: baseTime + idx,
        })),
      );
    }
  });
}
