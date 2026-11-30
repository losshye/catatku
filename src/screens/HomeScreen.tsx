import { useState } from 'react';
import { WalletIcon } from '../components/CategoryIcon';
import { SettingsSheet } from '../components/SettingsSheet';
import { TransactionRow } from '../components/TransactionRow';
import { WalletSheet } from '../components/WalletSheet';
import { deriveHomeReadModel } from '../db/ledger';
import { formatMonthLabel, toLocalDateString } from '../domain/date';
import { formatRupiah } from '../domain/money';
import { buildTransactionRowModel } from '../domain/transactionRow';
import { WALLET_TYPE_LABELS } from '../domain/wallet';
import { useLedgerSnapshot } from '../hooks/useLedger';

interface HomeScreenProps {
  onOpenCategoryHistory?: (categoryId: string) => void;
}

export function HomeScreen({ onOpenCategoryHistory }: HomeScreenProps) {
  const today = toLocalDateString();
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);

  const snapshot = useLedgerSnapshot();
  const { currentMonth, summary, budgetProgress, totalRemainingBudget, recentFive } =
    deriveHomeReadModel(snapshot, today);

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold tracking-tight text-[var(--accent)]">Catatku</span>
        <div className="no-print flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWalletSheetOpen(true)}
            className="pressable card-surface min-h-[44px] rounded-xl px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            Kelola Dompet
          </button>
          <button
            type="button"
            onClick={() => setSettingsSheetOpen(true)}
            className="pressable card-surface min-h-[44px] rounded-xl px-3 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
          >
            Pengaturan
          </button>
        </div>
      </div>

      <header className="card-surface rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">Total saldo</p>
          <h1 className="tabular-nums mt-1 text-3xl font-semibold tracking-tight">
            {formatRupiah(snapshot.totalBalance)}
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4">
          <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2.5">
            <p className="text-xs text-[var(--text-muted)]">Pemasukan</p>
            <p className="tabular-nums mt-0.5 text-sm font-medium text-[var(--income)]">
              {formatRupiah(summary.totalIncome, { signed: true })}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2.5">
            <p className="text-xs text-[var(--text-muted)]">Pengeluaran</p>
            <p className="tabular-nums mt-0.5 text-sm font-medium text-[var(--expense)]">
              {formatRupiah(-summary.totalExpense, { signed: true })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <span>
            {formatMonthLabel(currentMonth)} · Hari ini{' '}
            <strong className="tabular-nums font-medium text-[var(--text)]">
              {formatRupiah(summary.todayExpense)}
            </strong>
          </span>
          {budgetProgress.length > 0 && (
            <span
              className={`tabular-nums rounded-md px-2 py-0.5 font-medium ${
                totalRemainingBudget < 0
                  ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                  : 'bg-[var(--accent-soft)] text-[var(--accent)]'
              }`}
            >
              Sisa anggaran {formatRupiah(totalRemainingBudget)}
            </span>
          )}
        </div>
      </header>

      <div className="space-y-2.5">
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">Dompet</h2>
        <div className="grid grid-cols-2 gap-2.5">
          {snapshot.wallets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWalletSheetOpen(true)}
              className="pressable card-surface flex min-h-[76px] flex-col justify-between rounded-2xl p-3.5 text-left hover:border-[var(--border-strong)]"
            >
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--text-muted)]">
                  <WalletIcon type={w.type} className="h-4 w-4" />
                </span>
                <span className="truncate font-medium">
                  {w.name} · {WALLET_TYPE_LABELS[w.type]}
                </span>
              </div>
              <p className="tabular-nums mt-2 text-base font-semibold tracking-tight">
                {formatRupiah(snapshot.balances.get(w.id) ?? w.initialBalance)}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">Transaksi terbaru</h2>
        {recentFive.length === 0 ? (
          <div className="card-surface rounded-2xl p-5 text-center">
            <p className="text-sm font-medium text-[var(--text)]">Belum ada transaksi</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Ketuk menu Catat di bawah untuk mencatat dalam 3 langkah.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {recentFive.map((tx) => (
              <li key={tx.id}>
                <TransactionRow
                  model={buildTransactionRowModel(tx, {
                    categoriesById: snapshot.categoriesById,
                    walletsById: snapshot.walletsById,
                    mode: 'home',
                    today,
                  })}
                  onClick={() => {
                    if (tx.categoryId && onOpenCategoryHistory) {
                      onOpenCategoryHistory(tx.categoryId);
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <WalletSheet
        open={walletSheetOpen}
        wallets={snapshot.wallets}
        balances={snapshot.balances}
        onClose={() => setWalletSheetOpen(false)}
      />

      <SettingsSheet
        open={settingsSheetOpen}
        snapshot={snapshot}
        onClose={() => setSettingsSheetOpen(false)}
      />
    </section>
  );
}
