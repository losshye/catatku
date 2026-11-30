import { useState } from 'react';
import { EditTransactionSheet } from '../components/EditTransactionSheet';
import { TransactionRow } from '../components/TransactionRow';
import { deriveHistoryGroups } from '../db/ledger';
import { deleteTransaction, restoreTransaction } from '../db/transactions.repo';
import { formatDayLabel, toLocalDateString } from '../domain/date';
import { formatRupiah } from '../domain/money';
import { buildTransactionRowModel } from '../domain/transactionRow';
import type { Transaction } from '../domain/types';
import { useLedgerSnapshot } from '../hooks/useLedger';

interface HistoryScreenProps {
  initialCategoryId?: string;
}

export function HistoryScreen({ initialCategoryId = '' }: HistoryScreenProps) {
  const snapshot = useLedgerSnapshot();

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [walletId, setWalletId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [lastDeleted, setLastDeleted] = useState<Transaction | null>(null);
  const [budgetAlertMessage, setBudgetAlertMessage] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(50);

  const today = toLocalDateString();
  const groups = deriveHistoryGroups(snapshot, {
    query,
    categoryId: categoryId || undefined,
    walletId: walletId || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const totalItemsCount = groups.reduce((acc, g) => acc + g.items.length, 0);
  const visibleGroups: typeof groups = [];
  let remaining = visibleLimit;
  for (const group of groups) {
    if (remaining <= 0) break;
    if (group.items.length <= remaining) {
      visibleGroups.push(group);
      remaining -= group.items.length;
    } else {
      visibleGroups.push({ ...group, items: group.items.slice(0, remaining) });
      remaining = 0;
    }
  }

  async function handleDelete(tx: Transaction) {
    const removed = await deleteTransaction(tx.id);
    if (removed) {
      setLastDeleted(removed);
    }
  }

  async function handleUndoDelete() {
    if (!lastDeleted) return;
    await restoreTransaction(lastDeleted);
    setLastDeleted(null);
  }

  const hasActiveFilter = Boolean(query || categoryId || walletId || startDate || endDate);

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Riwayat</h1>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategoryId('');
              setWalletId('');
              setStartDate('');
              setEndDate('');
            }}
            className="min-h-[44px] px-2 text-xs font-semibold text-[var(--accent)]"
          >
            Reset filter
          </button>
        )}
      </header>

      <div className="card-surface space-y-2.5 rounded-2xl p-3">
        <div className="relative">
          <label htmlFor="history-search" className="sr-only">
            Cari catatan atau kategori
          </label>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          >
            <path d="m21 21-4.3-4.3M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />
          </svg>
          <input
            id="history-search"
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari transaksi"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="history-category" className="mb-1 block text-xs text-[var(--text-muted)]">
              Kategori
            </label>
            <select
              id="history-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
            >
              <option value="">Semua kategori</option>
              {snapshot.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="history-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
              Dompet
            </label>
            <select
              id="history-wallet"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
            >
              <option value="">Semua dompet</option>
              {snapshot.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="history-start" className="mb-1 block text-xs text-[var(--text-muted)]">
              Dari tanggal
            </label>
            <input
              id="history-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="history-end" className="mb-1 block text-xs text-[var(--text-muted)]">
              Sampai tanggal
            </label>
            <input
              id="history-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
            />
          </div>
        </div>
      </div>

      {budgetAlertMessage && (
        <div
          role="status"
          className="status-enter flex items-center justify-between gap-2 rounded-2xl border border-[var(--warning)] bg-[var(--warning-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--warning)]"
        >
          <span>{budgetAlertMessage}</span>
          <button
            type="button"
            onClick={() => setBudgetAlertMessage(null)}
            className="min-h-[44px] px-2 text-xs font-semibold"
          >
            Tutup
          </button>
        </div>
      )}

      {lastDeleted && (
        <div
          role="status"
          className="status-enter flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3.5 py-2 text-sm"
        >
          <span className="font-medium">Transaksi dihapus</span>
          <button
            type="button"
            onClick={() => void handleUndoDelete()}
            className="pressable min-h-[44px] rounded-xl bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-text)]"
          >
            Batalkan
          </button>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="card-surface rounded-2xl p-5 text-center">
          <p className="text-sm font-medium text-[var(--text)]">Tidak ada transaksi yang cocok</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Coba ubah filter atau catat transaksi baru.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleGroups.map((group) => (
            <div key={group.date} className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
                <h2 className="font-semibold text-[var(--text)]">
                  {formatDayLabel(group.date, today)}
                </h2>
                <div className="tabular-nums flex items-center gap-2 font-medium">
                  {group.totalIncome > 0 && (
                    <span className="text-[var(--income)]">
                      {formatRupiah(group.totalIncome, { signed: true })}
                    </span>
                  )}
                  {group.totalExpense > 0 && (
                    <span className="text-[var(--expense)]">
                      {formatRupiah(-group.totalExpense, { signed: true })}
                    </span>
                  )}
                </div>
              </div>

              <ul className="space-y-2">
                {group.items.map((tx) => {
                  const model = buildTransactionRowModel(tx, {
                    categoriesById: snapshot.categoriesById,
                    walletsById: snapshot.walletsById,
                    mode: 'history',
                  });

                  return (
                    <li key={tx.id}>
                      <TransactionRow
                        model={model}
                        actions={
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingTx(tx)}
                              aria-label={`Ubah transaksi ${tx.note || model.title}`}
                              className="pressable min-h-[44px] rounded-xl border border-[var(--border)] px-3 text-xs font-medium hover:border-[var(--border-strong)]"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(tx)}
                              aria-label={`Hapus transaksi ${tx.note || model.title}`}
                              className="pressable min-h-[44px] rounded-xl border border-[var(--border)] px-3 text-xs font-medium text-[var(--danger)] hover:border-[var(--danger)]"
                            >
                              Hapus
                            </button>
                          </>
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {totalItemsCount > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 50)}
              className="pressable card-surface min-h-[44px] w-full rounded-2xl text-xs font-semibold text-[var(--accent)] hover:border-[var(--border-strong)]"
            >
              Muat 50 lagi ({totalItemsCount - visibleLimit} tersisa)
            </button>
          )}
        </div>
      )}

      {editingTx && (
        <EditTransactionSheet
          key={editingTx.id}
          transaction={editingTx}
          categories={snapshot.categories}
          wallets={snapshot.wallets}
          onClose={() => setEditingTx(null)}
          onSaved={(alert) => setBudgetAlertMessage(alert)}
        />
      )}
    </section>
  );
}
