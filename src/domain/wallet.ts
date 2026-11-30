import type { Transaction, Wallet, WalletType } from './types';

export const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Tunai',
  bank: 'Rekening Bank',
  ewallet: 'E-Wallet',
};

export function computeWalletBalance(
  wallet: Wallet,
  transactions: Transaction[],
): number {
  let balance = wallet.initialBalance;

  for (const tx of transactions) {
    if (tx.type === 'income' && tx.walletId === wallet.id) {
      balance += tx.amount;
    } else if (tx.type === 'expense' && tx.walletId === wallet.id) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.walletId === wallet.id) {
        balance -= tx.amount;
      }
      if (tx.toWalletId === wallet.id) {
        balance += tx.amount;
      }
    }
  }

  return balance;
}

export function computeAllWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[],
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const wallet of wallets) {
    balances.set(wallet.id, computeWalletBalance(wallet, transactions));
  }
  return balances;
}
