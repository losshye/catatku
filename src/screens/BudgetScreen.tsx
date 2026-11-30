import { useState, type FormEvent } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  copyBudgetsFromPreviousMonth,
  deleteBudget,
  upsertBudget,
} from '../db/budgets.repo';
import { deriveBudgetReadModel } from '../db/ledger';
import {
  contributeSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
} from '../db/savings.repo';
import { createDebt, deleteDebt, recordDebtPayment } from '../db/debts.repo';
import { computeDebtSummary } from '../domain/debt';
import type { DebtDirection } from '../domain/types';
import {
  formatCycleLabel,
  formatDayLabel,
  getCycleMonthKey,
  getNextMonthKey,
  getPreviousMonthKey,
  toLocalDateString,
} from '../domain/date';
import { formatRupiah, parseRupiahDigits } from '../domain/money';
import { computeSavingsProgress } from '../domain/savings';
import { useCycleStartDay, useLedgerSnapshot } from '../hooks/useLedger';

export function BudgetScreen() {
  const today = toLocalDateString();
  const cycleStartDay = useCycleStartDay();
  const [activeTab, setActiveTab] = useState<'budget' | 'savings' | 'debts'>('budget');
  const [month, setMonth] = useState<string>(() => getCycleMonthKey(today, cycleStartDay));
  const [categoryId, setCategoryId] = useState<string>('');
  const [limitText, setLimitText] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [goalName, setGoalName] = useState('');
  const [goalTargetText, setGoalTargetText] = useState('');
  const [goalCurrentText, setGoalCurrentText] = useState('');
  const [goalDate, setGoalDate] = useState(today);
  const [deltaByGoalId, setDeltaByGoalId] = useState<Record<string, string>>({});
  const [goalError, setGoalError] = useState<string | null>(null);

  const [debtPerson, setDebtPerson] = useState('');
  const [debtDirection, setDebtDirection] = useState<DebtDirection>('lent');
  const [debtAmountText, setDebtAmountText] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [debtPayById, setDebtPayById] = useState<Record<string, string>>({});
  const [debtError, setDebtError] = useState<string | null>(null);

  const snapshot = useLedgerSnapshot();
  const { progressList, hasPreviousMonthBudgets, expenseCategories } = deriveBudgetReadModel(
    snapshot,
    month,
    cycleStartDay,
  );
  const savingsList = snapshot.savingsGoals.map((g) => computeSavingsProgress(g, today));
  const debtSummary = computeDebtSummary(snapshot.debts);

  const effectiveCategoryId =
    expenseCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (expenseCategories[0]?.id ?? '');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      await upsertBudget({
        categoryId: effectiveCategoryId,
        month,
        limitAmount: parseRupiahDigits(limitText),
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

  async function handleAddGoal(e: FormEvent) {
    e.preventDefault();
    setGoalError(null);
    try {
      await createSavingsGoal({
        name: goalName,
        targetAmount: parseRupiahDigits(goalTargetText),
        currentAmount: goalCurrentText ? parseRupiahDigits(goalCurrentText) : 0,
        targetDate: goalDate,
      });
      setGoalName('');
      setGoalTargetText('');
      setGoalCurrentText('');
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Gagal menyimpan tujuan tabungan.');
    }
  }

  async function handleContribute(goalId: string, sign: 1 | -1) {
    setGoalError(null);
    const raw = deltaByGoalId[goalId] ?? '';
    try {
      const amount = parseRupiahDigits(raw);
      await contributeSavingsGoal(goalId, sign * amount);
      setDeltaByGoalId((prev) => ({ ...prev, [goalId]: '' }));
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Nominal perubahan tidak valid.');
    }
  }

  async function handleAddDebt(e: FormEvent) {
    e.preventDefault();
    setDebtError(null);
    try {
      await createDebt({
        personName: debtPerson,
        direction: debtDirection,
        totalAmount: parseRupiahDigits(debtAmountText),
        note: debtNote,
      });
      setDebtPerson('');
      setDebtAmountText('');
      setDebtNote('');
    } catch (err) {
      setDebtError(err instanceof Error ? err.message : 'Gagal menyimpan catatan hutang.');
    }
  }

  async function handleDebtPay(debtId: string, amount?: number) {
    setDebtError(null);
    try {
      const payAmount = amount ?? parseRupiahDigits(debtPayById[debtId] ?? '');
      await recordDebtPayment(debtId, payAmount);
      setDebtPayById((prev) => ({ ...prev, [debtId]: '' }));
    } catch (err) {
      setDebtError(err instanceof Error ? err.message : 'Nominal pembayaran tidak valid.');
    }
  }

  return (
    <section className="space-y-5">
      <div className="no-print grid grid-cols-3 gap-1 rounded-2xl bg-[var(--surface-muted)] p-1">
        <button
          type="button"
          onClick={() => setActiveTab('budget')}
          className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
            activeTab === 'budget'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
              : 'text-[var(--text-muted)]'
          }`}
        >
          Anggaran
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('savings')}
          className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
            activeTab === 'savings'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
              : 'text-[var(--text-muted)]'
          }`}
        >
          Tabungan ({savingsList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('debts')}
          className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
            activeTab === 'debts'
              ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
              : 'text-[var(--text-muted)]'
          }`}
        >
          Hutang ({debtSummary.activeCount})
        </button>
      </div>

      {activeTab === 'debts' ? (
        <div className="space-y-5">
          <header>
            <h1 className="text-xl font-semibold tracking-tight">Hutang & Patungan</h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Catat piutang patungan dan hutang cicilan terpisah dari grafik pemasukan/pengeluaran.
            </p>
          </header>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="card-surface rounded-2xl p-3.5">
              <p className="text-xs text-[var(--text-muted)]">Piutang (harus ditagih)</p>
              <p className="tabular-nums mt-1 text-base font-semibold text-[var(--income)]">
                {formatRupiah(debtSummary.totalLentRemaining)}
              </p>
            </div>
            <div className="card-surface rounded-2xl p-3.5">
              <p className="text-xs text-[var(--text-muted)]">Hutang (harus dibayar)</p>
              <p className="tabular-nums mt-1 text-base font-semibold text-[var(--expense)]">
                {formatRupiah(debtSummary.totalBorrowedRemaining)}
              </p>
            </div>
          </div>

          {snapshot.debts.length === 0 ? (
            <div className="card-surface rounded-2xl p-5 text-center">
              <p className="text-sm font-medium text-[var(--text)]">Belum ada catatan hutang/piutang</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Catat patungan teman atau pinjaman di bawah ini.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {snapshot.debts.map((d) => {
                const remaining = Math.max(0, d.totalAmount - d.paidAmount);
                const settled = remaining === 0;
                const percent = Math.min(100, Math.floor((d.paidAmount * 100) / d.totalAmount));
                return (
                  <li key={d.id} className="card-surface rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold">{d.personName}</span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                              d.direction === 'lent'
                                ? 'bg-[var(--income-soft)] text-[var(--income)]'
                                : 'bg-[var(--expense-soft)] text-[var(--expense)]'
                            }`}
                          >
                            {d.direction === 'lent' ? 'Piutang' : 'Hutang'}
                          </span>
                          {settled && (
                            <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                              Lunas
                            </span>
                          )}
                        </div>
                        {d.note && (
                          <p
                            title={d.note}
                            className="mt-0.5 break-words [overflow-wrap:anywhere] line-clamp-2 text-xs text-[var(--text-muted)]"
                          >
                            {d.note}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteDebt(d.id)}
                        className="shrink-0 min-h-[40px] px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        Hapus
                      </button>
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="h-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-200 ease-[var(--ease-out)]"
                        style={{ transform: `scaleX(${percent / 100})` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="tabular-nums">
                        Dibayar {formatRupiah(d.paidAmount)} / {formatRupiah(d.totalAmount)}
                      </span>
                      <span className="tabular-nums font-semibold text-[var(--text)]">
                        {settled ? 'Lunas' : `Sisa ${formatRupiah(remaining)}`}
                      </span>
                    </div>

                    {!settled && (
                      <div className="no-print flex items-center gap-2 border-t border-[var(--border)] pt-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={debtPayById[d.id] ?? ''}
                          onChange={(e) =>
                            setDebtPayById((prev) => ({
                              ...prev,
                              [d.id]: e.target.value.replace(/[^\d]/g, ''),
                            }))
                          }
                          placeholder="Nominal cicil (Rp)"
                          className="tabular-nums min-h-[40px] min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleDebtPay(d.id)}
                          className="pressable card-surface shrink-0 min-h-[40px] rounded-xl px-3 text-xs font-semibold text-[var(--text)]"
                        >
                          Cicil
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDebtPay(d.id, remaining)}
                          className="pressable min-h-[40px] rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-text)]"
                        >
                          Lunas
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleAddDebt} className="card-surface rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-semibold">Tambah Catatan Hutang / Piutang</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { key: 'lent', label: 'Piutang (Teman pinjam)' },
                { key: 'borrowed', label: 'Hutang (Saya pinjam)' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDebtDirection(opt.key)}
                  className={`min-h-[40px] rounded-xl px-2 text-xs font-semibold ${
                    debtDirection === opt.key
                      ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                      : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={debtPerson}
              onChange={(e) => setDebtPerson(e.target.value)}
              placeholder="Nama orang (mis. Maya, Budi)"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
            <input
              type="text"
              inputMode="numeric"
              value={debtAmountText}
              onChange={(e) => setDebtAmountText(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Nominal total (Rp)"
              className="tabular-nums min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
            <input
              type="text"
              value={debtNote}
              onChange={(e) => setDebtNote(e.target.value)}
              placeholder="Catatan (opsional, mis. Patungan makan)"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />

            {debtError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {debtError}
              </p>
            )}

            <button
              type="submit"
              className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
            >
              Simpan Catatan
            </button>
          </form>
        </div>
      ) : activeTab === 'savings' ? (
        <div className="space-y-5">
          <header>
            <h1 className="text-xl font-semibold tracking-tight">Tujuan Tabungan</h1>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Progres dicatat terpisah dari saldo dompet agar tidak dobel hitung.
            </p>
          </header>

          {savingsList.length === 0 ? (
            <div className="card-surface rounded-2xl p-5 text-center">
              <p className="text-sm font-medium text-[var(--text)]">Belum ada tujuan tabungan</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Buat target dana darurat, gadget, atau liburan di bawah ini.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {savingsList.map((item) => {
                const barScale = Math.min(1, Math.max(0, item.percent / 100));
                const deadlineText = item.isCompleted
                  ? 'Target tercapai'
                  : item.daysLeft < 0
                    ? `Lewat ${Math.abs(item.daysLeft)} hari (${formatDayLabel(item.goal.targetDate, today)})`
                    : item.daysLeft === 0
                      ? 'Tenggat hari ini'
                      : `${item.daysLeft} hari lagi (${formatDayLabel(item.goal.targetDate, today)})`;

                return (
                  <li key={item.goal.id} className="card-surface rounded-2xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold">{item.goal.name}</span>
                          {item.isCompleted && (
                            <span className="rounded-md bg-[var(--income-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--income)]">
                              Tercapai
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{deadlineText}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteSavingsGoal(item.goal.id)}
                        className="min-h-[44px] px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
                      >
                        Hapus
                      </button>
                    </div>

                    <div
                      role="progressbar"
                      aria-valuenow={item.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progres tabungan ${item.goal.name}`}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]"
                    >
                      <div
                        className={`h-full w-full origin-left rounded-full transition-transform duration-200 ease-[var(--ease-out)] ${
                          item.isCompleted ? 'bg-[var(--income)]' : 'bg-[var(--accent)]'
                        }`}
                        style={{ transform: `scaleX(${barScale})` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span className="tabular-nums">
                        {formatRupiah(item.goal.currentAmount)} / {formatRupiah(item.goal.targetAmount)} (
                        {item.percent}%)
                      </span>
                      <span className="tabular-nums font-semibold text-[var(--text)]">
                        {item.remaining > 0 ? `Kurang ${formatRupiah(item.remaining)}` : 'Lunas'}
                      </span>
                    </div>

                    <div className="no-print flex items-center gap-2 border-t border-[var(--border)] pt-3">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={deltaByGoalId[item.goal.id] ?? ''}
                        onChange={(e) =>
                          setDeltaByGoalId((prev) => ({
                            ...prev,
                            [item.goal.id]: e.target.value.replace(/[^\d]/g, ''),
                          }))
                        }
                        placeholder="Nominal (Rp)"
                        aria-label={`Nominal setor atau tarik ${item.goal.name}`}
                        className="tabular-nums min-h-[40px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleContribute(item.goal.id, 1)}
                        className="pressable min-h-[40px] rounded-xl bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-text)]"
                      >
                        + Setor
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleContribute(item.goal.id, -1)}
                        className="pressable card-surface min-h-[40px] rounded-xl px-3 text-xs font-medium text-[var(--text)]"
                      >
                        - Tarik
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleAddGoal} className="card-surface rounded-2xl p-4 space-y-3">
            <h2 className="text-sm font-semibold">Tambah Tujuan Tabungan</h2>
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Nama target (mis. Dana Darurat, Laptop)"
              className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={goalTargetText}
                onChange={(e) => setGoalTargetText(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Target (Rp)"
                className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                value={goalCurrentText}
                onChange={(e) => setGoalCurrentText(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Awal (opsional)"
                className="tabular-nums min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="savings-target-date" className="mb-1 block text-xs text-[var(--text-muted)]">
                Tenggat waktu
              </label>
              <input
                id="savings-target-date"
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 text-sm"
              />
            </div>

            {goalError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {goalError}
              </p>
            )}

            <button
              type="submit"
              className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)]"
            >
              Simpan Tujuan Tabungan
            </button>
          </form>
        </div>
      ) : (
        <>
          <header className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Anggaran</h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setMonth((m) => getPreviousMonthKey(m))}
            className="pressable card-surface flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm hover:border-[var(--border-strong)]"
          >
            ←
          </button>
          <span className="min-w-[116px] text-center text-xs font-semibold">
            {formatCycleLabel(month, cycleStartDay)}
          </span>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setMonth((m) => getNextMonthKey(m))}
            className="pressable card-surface flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm hover:border-[var(--border-strong)]"
          >
            →
          </button>
        </div>
      </header>

      {progressList.length === 0 ? (
        <div className="card-surface rounded-2xl p-5 space-y-3">
          <p className="text-sm text-[var(--text-muted)]">
            Belum ada anggaran untuk {formatCycleLabel(month, cycleStartDay)}.
          </p>
          {hasPreviousMonthBudgets && (
            <button
              type="button"
              onClick={() => void handleCopyPrevious()}
              className="pressable min-h-[44px] w-full rounded-xl border border-[var(--accent)] bg-[var(--accent-soft)] px-4 text-sm font-semibold text-[var(--accent)]"
            >
              Salin dari bulan lalu
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {progressList.map((item) => {
            const cat = snapshot.categoriesById.get(item.budget.categoryId);
            const barScale = Math.min(1, Math.max(0, item.percent / 100));
            const barColor =
              item.status === 'exceeded'
                ? 'bg-[var(--danger)]'
                : item.status === 'warning'
                  ? 'bg-[var(--warning)]'
                  : 'bg-[var(--accent)]';

            return (
              <li key={item.budget.id} className="card-surface rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-muted)]">
                      <CategoryIcon icon={cat?.icon ?? '🏷️'} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold">{cat?.name ?? 'Kategori'}</span>
                        {item.status === 'warning' && (
                          <span className="rounded-md bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--warning)]">
                            80%+ terpakai
                          </span>
                        )}
                        {item.status === 'exceeded' && (
                          <span className="rounded-md bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--danger)]">
                            Melebihi batas
                          </span>
                        )}
                      </div>
                      <p className="tabular-nums text-xs text-[var(--text-muted)]">
                        {item.percent}% terpakai
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteBudget(item.budget.id)}
                    aria-label={`Hapus anggaran ${cat?.name ?? ''}`}
                    className="min-h-[44px] px-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--danger)]"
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
                    className={`h-full w-full origin-left rounded-full transition-transform duration-200 ease-[var(--ease-out)] ${barColor}`}
                    style={{ transform: `scaleX(${barScale})` }}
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

      <form onSubmit={handleSubmit} className="card-surface rounded-2xl p-4 space-y-3">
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
                {c.name}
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
          className="pressable min-h-[44px] w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
        >
          Simpan Anggaran
        </button>
      </form>
        </>
      )}
    </section>
  );
}
