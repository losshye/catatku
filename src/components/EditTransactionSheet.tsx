import { useState, type FormEvent } from 'react';
import { createBookmark } from '../db/bookmarks.repo';
import {
  formatBudgetAlertMessage,
  updateTransaction,
} from '../db/transactions.repo';
import { filterCategoriesForTransaction } from '../domain/category';
import { parseRupiahDigits } from '../domain/money';
import type { Category, Transaction, Wallet } from '../domain/types';
import { BottomSheet } from './BottomSheet';

interface EditTransactionSheetProps {
  transaction: Transaction | null;
  categories: Category[];
  wallets: Wallet[];
  onClose: () => void;
  onSaved?: (alertMessage: string | null) => void;
}

export function EditTransactionSheet({
  transaction,
  categories,
  wallets,
  onClose,
  onSaved,
}: EditTransactionSheetProps) {
  const [amountText, setAmountText] = useState(() => (transaction ? String(transaction.amount) : ''));
  const [categoryId, setCategoryId] = useState(() => transaction?.categoryId ?? '');
  const [walletId, setWalletId] = useState(() => transaction?.walletId ?? '');
  const [toWalletId, setToWalletId] = useState(() => transaction?.toWalletId ?? '');
  const [date, setDate] = useState(() => transaction?.date ?? '');
  const [note, setNote] = useState(() => transaction?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [bookmarkSaved, setBookmarkSaved] = useState(false);

  if (!transaction) return null;

  const txType = transaction.type;
  const editCategories =
    txType === 'transfer'
      ? []
      : filterCategoriesForTransaction(categories, txType, { includeHidden: true });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!transaction) return;
    setError(null);

    try {
      const { budgetAlert } = await updateTransaction(transaction.id, {
        type: txType,
        amount: parseRupiahDigits(amountText),
        categoryId: txType === 'transfer' ? null : categoryId || null,
        walletId,
        toWalletId: txType === 'transfer' ? toWalletId || null : null,
        date,
        note,
      });
      onSaved?.(budgetAlert ? formatBudgetAlertMessage(budgetAlert) : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui transaksi.');
    }
  }

  return (
    <BottomSheet open={true} title="Ubah Transaksi" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label htmlFor="edit-amount" className="mb-1 block text-xs text-[var(--text-muted)]">
            Nominal (Rp)
          </label>
          <input
            id="edit-amount"
            type="text"
            inputMode="numeric"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value.replace(/[^\d]/g, ''))}
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>

        {txType !== 'transfer' && (
          <div>
            <label htmlFor="edit-category" className="mb-1 block text-xs text-[var(--text-muted)]">
              Kategori
            </label>
            <select
              id="edit-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            >
              {editCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="edit-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
              {txType === 'transfer' ? 'Dompet asal' : 'Dompet'}
            </label>
            <select
              id="edit-wallet"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {txType === 'transfer' ? (
            <div>
              <label htmlFor="edit-to-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
                Dompet tujuan
              </label>
              <select
                id="edit-to-wallet"
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              >
                {wallets
                  .filter((w) => w.id !== walletId)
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
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>
          )}
        </div>

        {txType === 'transfer' && (
          <div>
            <label htmlFor="edit-date" className="mb-1 block text-xs text-[var(--text-muted)]">
              Tanggal
            </label>
            <input
              id="edit-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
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
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[var(--danger)]">
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            className="pressable min-h-[44px] flex-1 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
          >
            Simpan Perubahan
          </button>
          <button
            type="button"
            disabled={bookmarkSaved}
            onClick={() => {
              const catName =
                categories.find((c) => c.id === categoryId)?.name ??
                (txType === 'transfer' ? 'Transfer' : 'Transaksi');
              const label = (note.trim() || catName).slice(0, 40);
              void createBookmark({
                label,
                type: txType,
                amount: parseRupiahDigits(amountText),
                categoryId: txType === 'transfer' ? null : categoryId || null,
                walletId,
                toWalletId: txType === 'transfer' ? toWalletId || null : null,
                note,
              }).then(() => setBookmarkSaved(true));
            }}
            className="pressable card-surface min-h-[44px] rounded-xl px-3 text-xs font-semibold text-[var(--accent)] disabled:opacity-60"
          >
            {bookmarkSaved ? 'Tersimpan ★' : '★ Bookmark'}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
