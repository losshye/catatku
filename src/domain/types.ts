export type WalletType = 'cash' | 'bank' | 'ewallet';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  createdAt: number;
}

export type CategoryType = 'expense' | 'income' | 'both';

export interface Category {
  id: string;
  name: string;
  icon: string;
  type: CategoryType;
  isDefault: boolean;
  isHidden: boolean;
  createdAt: number;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface TransactionSplit {
  categoryId: string;
  amount: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  walletId: string;
  toWalletId: string | null;
  date: string; // YYYY-MM-DD (local time)
  note: string;
  createdAt: number;
  splits?: TransactionSplit[];
}

export interface Budget {
  id: string;
  categoryId: string;
  month: string; // YYYY-MM
  limitAmount: number;
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly';

export interface RecurringRule {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  walletId: string;
  frequency: RecurringFrequency;
  nextDate: string; // YYYY-MM-DD (local time)
  note: string;
  isActive: boolean;
  createdAt: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD (local time)
  createdAt: number;
}

export interface SecurityEntry {
  id: 'pin' | 'biometric' | 'vault' | 'lockout';
  payload: string;
  updatedAt: number;
}

export interface TransactionBookmark {
  id: string;
  label: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  walletId: string;
  toWalletId: string | null;
  note: string;
  createdAt: number;
}

export type DebtDirection = 'lent' | 'borrowed';

export interface DebtRecord {
  id: string;
  personName: string;
  direction: DebtDirection;
  totalAmount: number;
  paidAmount: number;
  dueDate: string | null;
  note: string;
  createdAt: number;
}

export type ScreenKey = 'home' | 'input' | 'budget' | 'history' | 'report';
