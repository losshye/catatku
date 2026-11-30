import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { WalletSheet } from '../components/WalletSheet';
import { db } from '../db/database';
import { computeBudgetProgress, computeTotalRemainingBudget } from '../domain/budget';
import { formatDayLabel, formatMonthLabel, toLocalDateString, toMonthKey } from '../domain/date';
import { formatRupiah } from '../domain/money';
import { computeMonthlySummary } from '../domain/transaction';
import { computeAllWalletBalances, WALLET_TYPE_LABELS } from '../domain/wallet';

interface HomeScreenProps {
  onOpenCategoryHistory?: (categoryId: string) => void;
}

export function HomeScreen({ onOpenCategoryHistory }: HomeScreenProps) {
  const wallets = useLiveQuery(() => db.wallets.orderBy('createdAt').toArray(), []) ?? [];
  const categories = useLiveQuery(() => db.categories.toArray(), []) ?? [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? [];
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);

  const today = toLocalDateString();
  const currentMonth = toMonthKey(today);
  const budgets =
    useLiveQuery(() => db.budgets.where('month').equals(currentMonth).toArray(), [currentMonth]) ??
    [];
  const balances = computeAllWalletBalances(wallets, transactions);
  const totalBalance = wallets.reduce(
    (sum, w) => sum + (balances.get(w.id) ?? w.initialBalance),
    0,
  );
  const summary = computeMonthlySummary(transactions, currentMonth, today);
  const budgetProgress = budgets.map((b) => computeBudgetProgress(b, transactions));
  const totalRemainingBudget = computeTotalRemainingBudget(budgetProgress);

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const walletsById = new Map(wallets.map((w) => [w.id, w]));

  const recentFive = [...transactions]
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt))
    .slice(0, 5);

  return (
    <section className="space-y-5">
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

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Ringkasan {formatMonthLabel(currentMonth)}
          </p>
          <p className="tabular-nums text-xs text-[var(--text-muted)]">
            Hari ini: <span className="font-semibold text-[var(--text)]">{formatRupiah(summary.todayExpense)}</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Pemasukan</p>
            <p className="tabular-nums text-base font-semibold text-[var(--income)]">
              {formatRupiah(summary.totalIncome, { signed: true })}
            </p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-muted)]">Pengeluaran</p>
            <p className="tabular-nums text-base font-semibold text-[var(--expense)]">
              {formatRupiah(-summary.totalExpense, { signed: true })}
            </p>
          </div>
        </div>
        {budgetProgress.length > 0 && (
          <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs">
            <span className="text-[var(--text-muted)]">Sisa anggaran bulan ini</span>
            <span
              className={`tabular-nums font-semibold ${
                totalRemainingBudget < 0 ? 'text-[var(--danger)]' : 'text-[var(--text)]'
              }`}
            >
              {formatRupiah(totalRemainingBudget)}
            </span>
          </div>
        )}
      </div>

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

      <div className="space-y-2">
        <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
          5 Transaksi Terbaru
        </h2>
        {recentFive.length === 0 ? (
          <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-muted)]">
            Belum ada transaksi. Ketuk menu Catat untuk mulai mencatat.
          </p>
        ) : (
          <ul className="space-y-2">
            {recentFive.map((tx) => {
              const cat = tx.categoryId ? categoriesById.get(tx.categoryId) : undefined;
              const wallet = walletsById.get(tx.walletId);
              const toWallet = tx.toWalletId ? walletsById.get(tx.toWalletId) : undefined;
              const title =
                tx.type === 'transfer'
                  ? `Transfer ${wallet?.name ?? ''} → ${toWallet?.name ?? ''}`
                  : `${cat?.icon ?? '🏷️'} ${cat?.name ?? 'Kategori'}`;

              const amountText =
                tx.type === 'income'
                  ? formatRupiah(tx.amount, { signed: true })
                  : tx.type === 'expense'
                    ? formatRupiah(-tx.amount, { signed: true })
                    : formatRupiah(tx.amount);

              const amountClass =
                tx.type === 'income'
                  ? 'text-[var(--income)]'
                  : tx.type === 'expense'
                    ? 'text-[var(--expense)]'
                    : 'text-[var(--text)]';

              return (
                <li key={tx.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (tx.categoryId && onOpenCategoryHistory) {
                        onOpenCategoryHistory(tx.categoryId);
                      }
                    }}
                    className="flex min-h-[56px] w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-left"
                  >
                    <div>
                      <p className="text-sm font-medium">{title}</p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatDayLabel(tx.date, today)}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                    <span className={`tabular-nums text-sm font-semibold ${amountClass}`}>
                      {amountText}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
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
