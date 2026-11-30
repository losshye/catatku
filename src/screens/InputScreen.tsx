import { useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { CategorySheet } from '../components/CategorySheet';
import { Keypad } from '../components/Keypad';
import { ReceiptScanSheet } from '../components/ReceiptScanSheet';
import { createBookmark, deleteBookmark } from '../db/bookmarks.repo';
import {
  addTransaction,
  formatBudgetAlertMessage,
  getLastUsedWalletId,
} from '../db/transactions.repo';
import { toLocalDateString } from '../domain/date';
import { formatRupiah } from '../domain/money';
import { rankFavoriteCategories } from '../domain/transaction';
import type { TransactionType } from '../domain/types';
import { useLedgerSnapshot } from '../hooks/useLedger';

interface InputScreenProps {
  onSaved?: (message: string) => void;
}

const TX_TABS: Array<{ key: TransactionType; label: string }> = [
  { key: 'expense', label: 'Pengeluaran' },
  { key: 'income', label: 'Pemasukan' },
  { key: 'transfer', label: 'Transfer' },
];

export function InputScreen({ onSaved }: InputScreenProps) {
  const { wallets, categories, transactions, bookmarks } = useLedgerSnapshot();

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [digits, setDigits] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedWalletId, setSelectedWalletId] = useState<string>(() => getLastUsedWalletId() ?? '');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [date, setDate] = useState<string>(() => toLocalDateString());
  const [note, setNote] = useState('');
  const [adminFeeDigits, setAdminFeeDigits] = useState('');
  const [splitMode, setSplitMode] = useState(false);
  const [splitRows, setSplitRows] = useState<Array<{ categoryId: string; amountDigits: string }>>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [receiptSheetOpen, setReceiptSheetOpen] = useState(false);

  const effectiveWalletId =
    wallets.some((w) => w.id === selectedWalletId) ? selectedWalletId : (wallets[0]?.id ?? '');

  const availableDestinationWallets = wallets.filter((w) => w.id !== effectiveWalletId);
  const effectiveToWalletId =
    availableDestinationWallets.some((w) => w.id === toWalletId)
      ? toWalletId
      : (availableDestinationWallets[0]?.id ?? '');

  const rankedCategories =
    txType === 'transfer' ? [] : rankFavoriteCategories(categories, transactions, txType);

  const parsedAmount = digits ? Number(digits) : 0;

  async function handleSave() {
    setError(null);
    setFeedback(null);

    try {
      const adminFee =
        txType === 'transfer' && adminFeeDigits ? Number.parseInt(adminFeeDigits, 10) : 0;
      const splits =
        txType !== 'transfer' && splitMode && splitRows.length > 0
          ? splitRows.map((r) => ({
              categoryId: r.categoryId,
              amount: r.amountDigits ? Number.parseInt(r.amountDigits, 10) : 0,
            }))
          : undefined;
      const primaryCategoryId =
        txType === 'transfer'
          ? null
          : splits && splits.length > 0
            ? splits[0].categoryId
            : selectedCategoryId;

      const { budgetAlert } = await addTransaction({
        type: txType,
        amount: parsedAmount,
        categoryId: primaryCategoryId,
        walletId: effectiveWalletId,
        toWalletId: txType === 'transfer' ? effectiveToWalletId : null,
        date,
        note,
        adminFee,
        splits,
      });

      const baseMsg =
        txType === 'transfer'
          ? adminFee > 0
            ? `Transfer ${formatRupiah(parsedAmount)} + biaya admin ${formatRupiah(adminFee)} tersimpan.`
            : `Transfer ${formatRupiah(parsedAmount)} tersimpan.`
          : `${txType === 'income' ? 'Pemasukan' : 'Pengeluaran'} ${formatRupiah(parsedAmount)} tersimpan.`;

      const msg = budgetAlert ? `${baseMsg} ${formatBudgetAlertMessage(budgetAlert)}` : baseMsg;

      setDigits('');
      setNote('');
      setAdminFeeDigits('');
      setSplitMode(false);
      setSplitRows([]);
      setSelectedCategoryId(null);
      setFeedback(msg);
      onSaved?.(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    }
  }

  return (
    <section className="space-y-3.5">
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
        {TX_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setTxType(tab.key);
              setSelectedCategoryId(null);
              setError(null);
            }}
            aria-pressed={txType === tab.key}
            className={`pressable min-h-[44px] rounded-xl text-xs font-semibold ${
              txType === tab.key
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {bookmarks.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="Bookmark transaksi cepat">
          {bookmarks.slice(0, 6).map((bm) => (
            <div
              key={bm.id}
              className="card-surface flex shrink-0 items-center rounded-full pl-2.5 pr-1 py-1 text-xs"
            >
              <button
                type="button"
                title={`${bm.label} · ${formatRupiah(bm.amount)}`}
                onClick={() => {
                  setTxType(bm.type);
                  setDigits(String(bm.amount));
                  setSelectedCategoryId(bm.categoryId);
                  setSelectedWalletId(bm.walletId);
                  if (bm.toWalletId) setToWalletId(bm.toWalletId);
                  setNote(bm.note);
                  setDate(toLocalDateString());
                  setSplitMode(false);
                  setSplitRows([]);
                  setAdminFeeDigits('');
                  setError(null);
                }}
                className="max-w-[240px] truncate font-medium text-[var(--text)] pr-1.5"
              >
                ★ {bm.label} · {formatRupiah(bm.amount)}
              </button>
              <button
                type="button"
                aria-label={`Hapus bookmark ${bm.label}`}
                onClick={() => void deleteBookmark(bm.id)}
                className="rounded-full px-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--danger)]"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="card-surface rounded-2xl px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {txType === 'expense' ? 'Pengeluaran' : txType === 'income' ? 'Pemasukan' : 'Transfer'}
          </p>
          <div className="flex items-center gap-2">
            {txType !== 'transfer' && (
              <button
                type="button"
                onClick={() => setReceiptSheetOpen(true)}
                className="rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--accent)]"
              >
                Scan struk
              </button>
            )}
            {digits && (
              <button
                type="button"
                onClick={() => setDigits('')}
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
        <p
          data-testid="nominal-display"
          className={`tabular-nums mt-1 text-right text-3xl font-semibold tracking-tight ${
            txType === 'income'
              ? 'text-[var(--income)]'
              : txType === 'expense'
                ? 'text-[var(--text)]'
                : 'text-[var(--accent)]'
          }`}
        >
          {formatRupiah(parsedAmount)}
        </p>
      </div>

      {txType !== 'transfer' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[var(--text-secondary)]">Kategori</h2>
            <div className="flex items-center gap-2">
              {rankedCategories.length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!splitMode) {
                      const firstId = selectedCategoryId ?? rankedCategories[0]?.id ?? '';
                      const secondId =
                        rankedCategories.find((c) => c.id !== firstId)?.id ?? firstId;
                      setSplitRows([
                        { categoryId: firstId, amountDigits: digits },
                        { categoryId: secondId, amountDigits: '' },
                      ]);
                      setSplitMode(true);
                    } else {
                      setSplitMode(false);
                      setSplitRows([]);
                    }
                  }}
                  className="min-h-[44px] px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--accent)]"
                >
                  {splitMode ? '1 Kategori Saja' : '+ Bagi Kategori'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setCategorySheetOpen(true)}
                className="min-h-[44px] px-2 text-xs font-medium text-[var(--accent)]"
              >
                Kelola
              </button>
            </div>
          </div>

          {splitMode ? (
            <div className="panel-enter card-surface rounded-2xl p-3 space-y-2">
              {splitRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    aria-label={`Kategori bagian ${idx + 1}`}
                    value={row.categoryId}
                    onChange={(e) =>
                      setSplitRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, categoryId: e.target.value } : r)),
                      )
                    }
                    className="min-h-[40px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2 text-xs"
                  >
                    {rankedCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={`Nominal bagian ${idx + 1}`}
                    value={row.amountDigits}
                    onChange={(e) =>
                      setSplitRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? { ...r, amountDigits: e.target.value.replace(/\D/g, '') }
                            : r,
                        ),
                      )
                    }
                    placeholder="Rp"
                    className="tabular-nums min-h-[40px] w-28 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs"
                  />
                  {splitRows.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSplitRows((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Hapus bagian ${idx + 1}`}
                      className="min-h-[44px] min-w-[44px] px-2 text-xs text-[var(--danger)]"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setSplitRows((prev) => [
                      ...prev,
                      { categoryId: rankedCategories[0]?.id ?? '', amountDigits: '' },
                    ])
                  }
                  className="font-semibold text-[var(--accent)]"
                >
                  + Tambah bagian
                </button>
                <span className="tabular-nums text-[var(--text-muted)]">
                  Sisa dibagi:{' '}
                  <strong className="text-[var(--text)]">
                    {formatRupiah(
                      parsedAmount -
                        splitRows.reduce(
                          (sum, r) => sum + (r.amountDigits ? Number.parseInt(r.amountDigits, 10) : 0),
                          0,
                        ),
                    )}
                  </strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
            {rankedCategories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId(cat.id);
                    setError(null);
                  }}
                  aria-pressed={active}
                  className={`pressable flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <CategoryIcon icon={cat.icon} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </button>
              );
            })}
          </div>
          )}
        </div>
      )}

      <div className="card-surface rounded-2xl p-3 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="input-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
              {txType === 'transfer' ? 'Dompet asal' : 'Dompet'}
            </label>
            <select
              id="input-wallet"
              value={effectiveWalletId}
              onChange={(e) => setSelectedWalletId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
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
              <label htmlFor="input-to-wallet" className="mb-1 block text-xs text-[var(--text-muted)]">
                Dompet tujuan
              </label>
              <select
                id="input-to-wallet"
                value={effectiveToWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                disabled={availableDestinationWallets.length === 0}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              >
                {availableDestinationWallets.length === 0 ? (
                  <option value="">Tambah dompet lain dulu</option>
                ) : (
                  availableDestinationWallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="input-date" className="mb-1 block text-xs text-[var(--text-muted)]">
                Tanggal
              </label>
              <input
                id="input-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              />
            </div>
          )}
        </div>

        {txType === 'transfer' && (
          <div className="space-y-2.5">
            <div>
              <label htmlFor="input-date" className="mb-1 block text-xs text-[var(--text-muted)]">
                Tanggal
              </label>
              <input
                id="input-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="input-admin-fee"
                  className="text-xs text-[var(--text-muted)]"
                >
                  Biaya admin (opsional)
                </label>
                <div className="flex gap-1">
                  {[
                    { label: 'Gratis', val: '' },
                    { label: '1.000', val: '1000' },
                    { label: '2.500', val: '2500' },
                    { label: '6.500', val: '6500' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setAdminFeeDigits(preset.val)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium tabular-nums ${
                        adminFeeDigits === preset.val
                          ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="input-admin-fee"
                type="text"
                inputMode="numeric"
                value={adminFeeDigits}
                onChange={(e) => setAdminFeeDigits(e.target.value.replace(/\D/g, ''))}
                placeholder="0 (contoh: 2500)"
                className="tabular-nums min-h-[40px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs"
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="input-note" className="mb-1 block text-xs text-[var(--text-muted)]">
            Catatan
          </label>
          <input
            id="input-note"
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan (opsional)"
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>
      </div>

      <Keypad value={digits} onChange={setDigits} />

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger)]"
        >
          {error}
        </p>
      )}
      {feedback && (
        <p
          role="status"
          className="status-enter rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2.5 text-xs font-medium text-[var(--text)]"
        >
          {feedback}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          className="pressable min-h-[52px] flex-1 rounded-2xl bg-[var(--accent)] text-base font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
        >
          Simpan
        </button>
        {parsedAmount > 0 && (
          <button
            type="button"
            onClick={() => {
              const catName =
                categories.find((c) => c.id === selectedCategoryId)?.name ??
                (txType === 'transfer' ? 'Transfer' : 'Transaksi');
              const label = (note.trim() || catName).slice(0, 40);
              void createBookmark({
                label,
                type: txType,
                amount: parsedAmount,
                categoryId: txType === 'transfer' ? null : selectedCategoryId,
                walletId: effectiveWalletId,
                toWalletId: txType === 'transfer' ? effectiveToWalletId : null,
                note,
              })
                .then(() => setFeedback(`Bookmark "${label}" disimpan.`))
                .catch((err) =>
                  setError(err instanceof Error ? err.message : 'Gagal menyimpan bookmark.'),
                );
            }}
            aria-label="Simpan sebagai bookmark cepat"
            className="pressable card-surface min-h-[52px] rounded-2xl px-3.5 text-xs font-semibold text-[var(--accent)]"
          >
            ★ Bookmark
          </button>
        )}
      </div>

      <CategorySheet
        open={categorySheetOpen}
        categories={categories}
        onClose={() => setCategorySheetOpen(false)}
      />

      <ReceiptScanSheet
        open={receiptSheetOpen}
        onClose={() => setReceiptSheetOpen(false)}
        onApply={(parsed) => {
          if (parsed.amount) setDigits(String(parsed.amount));
          if (parsed.date) setDate(parsed.date);
          if (parsed.merchant) setNote(parsed.merchant);
        }}
      />
    </section>
  );
}
