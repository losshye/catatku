import { formatDayLabel } from './date';
import { formatRupiah } from './money';
import type { Category, Transaction, Wallet } from './types';

export type TransactionTone = 'income' | 'expense' | 'neutral';

export interface TransactionRowModel {
  title: string;
  subtitle: string;
  amountText: string;
  tone: TransactionTone;
  iconType: 'transfer' | 'category';
  icon: string;
}

export interface BuildTransactionRowOptions {
  categoriesById: Map<string, Category>;
  walletsById: Map<string, Wallet>;
  mode: 'home' | 'history';
  today?: string;
}

export function buildTransactionRowModel(
  tx: Transaction,
  opts: BuildTransactionRowOptions,
): TransactionRowModel {
  const { categoriesById, walletsById, mode, today } = opts;
  const cat = tx.categoryId ? categoriesById.get(tx.categoryId) : undefined;
  const fromWalletName = walletsById.get(tx.walletId)?.name ?? 'Dompet';
  const toWalletName = tx.toWalletId
    ? (walletsById.get(tx.toWalletId)?.name ?? 'Dompet')
    : 'Dompet';

  const isTransfer = tx.type === 'transfer';
  const title = isTransfer
    ? `Transfer ${fromWalletName} → ${toWalletName}`
    : (cat?.name ?? 'Kategori');

  let subtitle: string;
  if (mode === 'home') {
    const dayLabel = formatDayLabel(tx.date, today);
    subtitle = tx.note ? `${dayLabel} · ${tx.note}` : dayLabel;
  } else if (isTransfer) {
    subtitle = tx.note || 'Antar dompet';
  } else {
    subtitle = tx.note ? `${fromWalletName} · ${tx.note}` : fromWalletName;
  }

  const amountText =
    tx.type === 'income'
      ? formatRupiah(tx.amount, { signed: true })
      : tx.type === 'expense'
        ? formatRupiah(-tx.amount, { signed: true })
        : formatRupiah(tx.amount);

  const tone: TransactionTone =
    tx.type === 'income' ? 'income' : tx.type === 'expense' ? 'expense' : 'neutral';

  return {
    title,
    subtitle,
    amountText,
    tone,
    iconType: isTransfer ? 'transfer' : 'category',
    icon: cat?.icon ?? '🏷️',
  };
}
