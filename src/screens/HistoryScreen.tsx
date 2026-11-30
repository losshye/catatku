import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { db } from '../db/database';
import {
  deleteTransaction,
  restoreTransaction,
  updateTransaction,
} from '../db/transactions.repo';
import { filterCategoriesForTransaction } from '../domain/category';
import { formatDayLabel, toLocalDateString } from '../domain/date';
import { filterAndGroupTransactions } from '../domain/history';
import { formatRupiah } from '../domain/money';
import type { Transaction, TransactionType } from '../domain/types';

interface HistoryScreenProps {
  initialCategoryId?: string;
}

export function HistoryScreen({ initialCategoryId = '' }: HistoryScreenProps) {
  const wallets = useLiveQuery(() => db.wallets.orderBy('createdAt').toArray(), []) ?? [];
  const categories = useLiveQuery(() => db.categories.orderBy('createdAt').toArray(), []) ?? [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? [];

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [walletId, setWalletId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [lastDeleted, setLastDeleted] = useState<Transaction | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmountText, setEditAmountText] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editWalletId, setEditWalletId] = useState('');
  const [editToWalletId, setEditToWalletId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const today = toLocalDateString();
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const walletsById = new Map(wallets.map((w) => [w.id, w]));

  const groups = filterAndGroupTransactions(
    transactions,
    {
      query,
      categoryId: categoryId || undefined,
      walletId: walletId || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    },
    categoriesById,
  );

  function startEdit(tx: Transaction) {
    setEditingTx(tx);
    setEditType(tx.type);
    setEditAmountText(String(tx.amount));
    setEditCategoryId(tx.categoryId ?? '');
    setEditWalletId(tx.walletId);
    setEditToWalletId(tx.toWalletId ?? '');
    setEditDate(tx.date);
    setEditNote(tx.note);
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingTx) return;
    setEditError(null);

    const cleaned = editAmountText.replace(/[^\d]/g, '');
    const amount = cleaned ? Number(cleaned) : 0;

    try {
      await updateTransaction(editingTx.id, {
        type: editType,
        amount,
        categoryId: editType === 'transfer' ? null : editCategoryId || null,
        walletId: editWalletId,
        toWalletId: editType === 'transfer' ? editToWalletId || null : null,
        date: editDate,
        note: editNote,
      });
      setEditingTx(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal memperbarui transaksi.');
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

  const editCategories =
    editType === 'transfer'
      ? []
      : filterCategoriesForTransaction(categories, editType, { includeHidden: true });

  return (
    <section className="space-y-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Riwayat</h1>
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
            className="min-h-[44px] px-2 text-xs font-medium text-[var(--accent)]"
          >
            Reset filter
          </button>
        )}
      </header>

      <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <div>
          <label htmlFor="history-search" className="sr-only">
            Cari catatan atau kategori
          </label>
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan atau kategori..."
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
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
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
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
              {wallets.map((w) => (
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

      {lastDeleted && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-sm"
        >
          <span>Transaksi dihapus.</span>
          <button
            type="button"
            onClick={() => void handleUndoDelete()}
            className="min-h-[44px] rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-text)]"
          >
            Batalkan
          </button>
        </div>
      )}

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-muted)]">
          Tidak ada transaksi yang cocok.
        </p>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group.date} className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
                <h2 className="font-semibold text-[var(--text)]">
                  {formatDayLabel(group.date, today)}
                </h2>
                <div className="tabular-nums flex items-center gap-2">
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
                    <li
                      key={tx.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium">{title}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            {wallet?.name ?? 'Dompet'}
                            {tx.note ? ` · ${tx.note}` : ''}
                          </p>
                        </div>
                        <span className={`tabular-nums text-sm font-semibold ${amountClass}`}>
                          {amountText}
                        </span>
                      </div>

                      <div className="mt-2 flex justify-end gap-2 border-t border-[var(--border)] pt-2">
                        <button
                          type="button"
                          onClick={() => startEdit(tx)}
                          aria-label={`Ubah transaksi ${tx.note || title}`}
                          className="min-h-[44px] rounded-lg border border-[var(--border)] px-3 text-xs font-medium"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(tx)}
                          aria-label={`Hapus transaksi ${tx.note || title}`}
                          className="min-h-[44px] rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--danger)]"
                        >
                          Hapus
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {editingTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ubah Transaksi"
          className="fixed inset-0 z-30 flex items-end justify-center bg-black/40"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md space-y-3 rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] p-4 pb-6 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Ubah Transaksi</h2>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="min-h-[44px] min-w-[44px] rounded-lg px-3 text-sm text-[var(--text-muted)]"
              >
                Tutup
              </button>
            </div>

            <div>
              <label htmlFor="edit-amount" className="mb-1 block text-xs text-[var(--text-muted)]">
                Nominal (Rp)
              </label>
              <input
                id="edit-amount"
                type="text"
                inputMode="numeric"
                value={editAmountText}
                onChange={(e) => setEditAmountText(e.target.value.replace(/[^\d]/g, ''))}
                className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>

            {editType !== 'transfer' && (
              <div>
                <label htmlFor="edit-category" className="mb-1 block text-xs text-[var(--text-muted)]">
                  Kategori
                </label>
                <select
                  id="edit-category"
                  value={editCategoryId}
                  onChange={(e) => setEditCategoryId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                >
                  {editCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
                  {editType === 'transfer' ? 'Dompet asal' : 'Dompet'}
                </label>
                <select
                  id="edit-wallet"
                  value={editWalletId}
                  onChange={(e) => setEditWalletId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              {editType === 'transfer' ? (
                <div>
                  <label htmlFor="edit-to-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
                    Dompet tujuan
                  </label>
                  <select
                    id="edit-to-wallet"
                    value={editToWalletId}
                    onChange={(e) => setEditToWalletId(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                  >
                    {wallets
                      .filter((w) => w.id !== editWalletId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="edit-date" className="mb-1 block text-xs text-[var(--text-muted)]">
                    Tanggal
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                  />
                </div>
              )}
            </div>

            {editType === 'transfer' && (
              <div>
                <label htmlFor="edit-date" className="mb-1 block text-xs text-[var(--text-muted)]">
                  Tanggal
                </label>
                <input
                  id="edit-date"
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="edit-note" className="mb-1 block text-xs text-[var(--text-muted)]">
                Catatan
              </label>
              <input
                id="edit-note"
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>

            {editError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {editError}
              </p>
            )}

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
            >
              Simpan Perubahan
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
