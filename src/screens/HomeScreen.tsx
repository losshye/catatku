import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { WalletSheet } from '../components/WalletSheet';
import { db } from '../db/database';
import { formatRupiah } from '../domain/money';
import { computeAllWalletBalances, WALLET_TYPE_LABELS } from '../domain/wallet';

export function HomeScreen() {
  const wallets = useLiveQuery(() => db.wallets.orderBy('createdAt').toArray(), []) ?? [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? [];
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);

  const balances = computeAllWalletBalances(wallets, transactions);
  const totalBalance = wallets.reduce((sum, w) => sum + (balances.get(w.id) ?? w.initialBalance), 0);

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs text-[var(--text-muted)]">Total Saldo</p>
          <h1 className="tabular-nums text-2xl font-bold">{formatRupiah(totalBalance)}</h1>
        </div>
        <button
          type="button"
          onClick={() => setWalletSheetOpen(true)}
          className="min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium"
        >
          Kelola Dompet
        </button>
      </header>

      <div className="space-y-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
          Dompet
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {wallets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWalletSheetOpen(true)}
              className="min-h-[64px] rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left"
            >
              <p className="text-xs text-[var(--text-muted)]">
                {w.name} · {WALLET_TYPE_LABELS[w.type]}
              </p>
              <p className="tabular-nums mt-1 text-base font-semibold">
                {formatRupiah(balances.get(w.id) ?? w.initialBalance)}
              </p>
            </button>
          ))}
        </div>
      </div>

      <WalletSheet
        open={walletSheetOpen}
        wallets={wallets}
        balances={balances}
        onClose={() => setWalletSheetOpen(false)}
      />
    </section>
  );
}
