import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import {
  copyBudgetsFromPreviousMonth,
  deleteBudget,
  upsertBudget,
} from '../db/budgets.repo';
import { db } from '../db/database';
import { computeBudgetProgress } from '../domain/budget';
import { filterExpenseCategories } from '../domain/category';
import {
  formatMonthLabel,
  getNextMonthKey,
  getPreviousMonthKey,
  toLocalDateString,
  toMonthKey,
} from '../domain/date';
import { formatRupiah } from '../domain/money';

export function BudgetScreen() {
  const [month, setMonth] = useState<string>(() => toMonthKey(toLocalDateString()));
  const [categoryId, setCategoryId] = useState<string>('');
  const [limitText, setLimitText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const categories = useLiveQuery(() => db.categories.orderBy('createdAt').toArray(), []) ?? [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) ?? [];
  const budgets = useLiveQuery(() => db.budgets.where('month').equals(month).toArray(), [month]) ?? [];

  const prevMonth = getPreviousMonthKey(month);
  const prevMonthBudgets =
    useLiveQuery(() => db.budgets.where('month').equals(prevMonth).toArray(), [prevMonth]) ?? [];

  const expenseCategories = filterExpenseCategories(categories);
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const effectiveCategoryId =
    expenseCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (expenseCategories[0]?.id ?? '');

  const progressList = budgets.map((b) => computeBudgetProgress(b, transactions));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = limitText.replace(/[^\d]/g, '');
    const amount = cleaned ? Number(cleaned) : 0;

    try {
      await upsertBudget({
        categoryId: effectiveCategoryId,
        month,
        limitAmount: amount,
      });
      setLimitText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan anggaran.');
    }
  }

  async function handleCopyPrevious() {
    setError(null);
    await copyBudgetsFromPreviousMonth(month);
  }

  return (
    <section className="space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Anggaran</h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setMonth((m) => getPreviousMonthKey(m))}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            ←
          </button>
          <span className="min-w-[120px] text-center text-sm font-medium">
            {formatMonthLabel(month)}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setMonth((m) => getNextMonthKey(m))}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm"
          >
            →
          </button>
        </div>
      </header>

      {progressList.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            Belum ada anggaran untuk {formatMonthLabel(month)}.
          </p>
          {prevMonthBudgets.length > 0 && (
            <button
              type="button"
              onClick={() => void handleCopyPrevious()}
              className="min-h-[44px] w-full rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--text)]"
            >
              Salin dari bulan lalu
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {progressList.map((item) => {
            const cat = categoriesById.get(item.budget.categoryId);
            const barWidth = Math.min(100, Math.max(0, item.percent));
            const barColor =
              item.status === 'exceeded'
                ? 'bg-[var(--danger)]'
                : item.status === 'warning'
                  ? 'bg-[var(--warning)]'
                  : 'bg-[var(--accent)]';

            return (
              <li
                key={item.budget.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span aria-hidden="true">{cat?.icon ?? '🏷️'}</span>
                    <span className="font-medium">{cat?.name ?? 'Kategori'}</span>
                    {item.status === 'warning' && (
                      <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--warning)]">
                        80%+ terpakai
                      </span>
                    )}
                    {item.status === 'exceeded' && (
                      <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--danger)]">
                        Melebihi batas
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteBudget(item.budget.id)}
                    aria-label={`Hapus anggaran ${cat?.name ?? ''}`}
                    className="min-h-[44px] px-2 text-xs text-[var(--text-muted)]"
                  >
                    Hapus
                  </button>
                </div>

                <div
                  role="progressbar"
                  aria-valuenow={item.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progres anggaran ${cat?.name ?? ''}`}
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-200 ease-out ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="tabular-nums">
                    Terpakai {formatRupiah(item.spent)} / {formatRupiah(item.budget.limitAmount)}
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      item.remaining < 0 ? 'text-[var(--danger)]' : 'text-[var(--text)]'
                    }`}
                  >
                    {item.remaining < 0
                      ? `Lebih ${formatRupiah(Math.abs(item.remaining))}`
                      : `Sisa ${formatRupiah(item.remaining)}`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
      >
        <h2 className="text-sm font-semibold">Atur Anggaran Kategori</h2>

        <div>
          <label htmlFor="budget-category" className="mb-1 block text-xs text-[var(--text-muted)]">
            Kategori pengeluaran
          </label>
          <select
            id="budget-category"
            value={effectiveCategoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          >
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="budget-limit" className="mb-1 block text-xs text-[var(--text-muted)]">
            Batas bulanan (Rp)
          </label>
          <input
            id="budget-limit"
            type="text"
            inputMode="numeric"
            value={limitText}
            onChange={(e) => setLimitText(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="Contoh: 500000"
            className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs text-[var(--danger)]">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
        >
          Simpan Anggaran
        </button>
      </form>
    </section>
  );
}
