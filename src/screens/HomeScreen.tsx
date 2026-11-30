import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { CategoryIcon, TransferIcon, WalletIcon } from '../components/CategoryIcon';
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
  const today = toLocalDateString();
  const currentMonth = toMonthKey(today);
  const [walletSheetOpen, setWalletSheetOpen] = useState(false);

  const data = useLiveQuery(async () => {
    const [wallets, categories, transactions, budgets] = await Promise.all([
      db.wallets.orderBy('createdAt').toArray(),
      db.categories.toArray(),
      db.transactions.toArray(),
      db.budgets.where('month').equals(currentMonth).toArray(),
    ]);
    return { wallets, categories, transactions, budgets };
  }, [currentMonth]);

  const wallets = data?.wallets ?? [];
  const categories = data?.categories ?? [];
  const transactions = data?.transactions ?? [];
  const budgets = data?.budgets ?? [];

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
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold tracking-tight text-[var(--accent)]">Catatku</span>
        <button
          type="button"
          onClick={() => setWalletSheetOpen(true)}
          className="pressable card-surface min-h-[44px] rounded-xl px-3.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--border-strong)]"
        >
          Kelola Dompet
        </button>
      </div>

      <header className="card-surface rounded-2xl p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Total saldo
          </p>
          <h1 className="tabular-nums mt-1 text-3xl font-semibold tracking-tight">
            {formatRupiah(totalBalance)}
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
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">
          Dompet
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          {wallets.map((w) => (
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
                {formatRupiah(balances.get(w.id) ?? w.initialBalance)}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">
          Transaksi terbaru
        </h2>
        {recentFive.length === 0 ? (
          <div className="card-surface rounded-2xl p-5 text-center">
            <p className="text-sm font-medium text-[var(--text)]">Belum ada transaksi</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Ketuk menu Catat di bawah untuk mencatat dalam 3 langkah.
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {recentFive.map((tx) => {
              const cat = tx.categoryId ? categoriesById.get(tx.categoryId) : undefined;
              const wallet = walletsById.get(tx.walletId);
              const toWallet = tx.toWalletId ? walletsById.get(tx.toWalletId) : undefined;
              const title =
                tx.type === 'transfer'
                  ? `Transfer ${wallet?.name ?? ''} → ${toWallet?.name ?? ''}`
                  : (cat?.name ?? 'Kategori');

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
                    className="pressable card-surface flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left hover:border-[var(--border-strong)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text)]">
                        {tx.type === 'transfer' ? (
                          <TransferIcon />
                        ) : (
                          <CategoryIcon icon={cat?.icon ?? '🏷️'} />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{title}</p>
                        <p className="truncate text-xs text-[var(--text-muted)]">
                          {formatDayLabel(tx.date, today)}
                          {tx.note ? ` · ${tx.note}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className={`tabular-nums shrink-0 text-sm font-semibold ${amountClass}`}>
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
