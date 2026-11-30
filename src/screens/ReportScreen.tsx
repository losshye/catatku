import { useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  formatCycleLabel,
  getCycleMonthKey,
  getNextMonthKey,
  getPreviousMonthKey,
  toLocalDateString,
} from '../domain/date';
import { formatRupiah } from '../domain/money';
import { computeCategoryBreakdown, computeSixMonthTrend } from '../domain/report';
import { computeMonthlySummary } from '../domain/transaction';
import { useCycleStartDay, useLedgerSnapshot } from '../hooks/useLedger';

const DONUT_COLORS = [
  '#115e59',
  '#0f766e',
  '#b45309',
  '#991b1b',
  '#4f46e5',
  '#6d28d9',
  '#475569',
];

const SHORT_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function shortMonthLabel(month: string): string {
  const idx = Number(month.slice(5, 7)) - 1;
  return SHORT_BULAN[idx] ?? month.slice(5, 7);
}

export function ReportScreen() {
  const today = toLocalDateString();
  const cycleStartDay = useCycleStartDay();
  const [month, setMonth] = useState<string>(() => getCycleMonthKey(today, cycleStartDay));
  const snapshot = useLedgerSnapshot();

  const summary = computeMonthlySummary(snapshot.transactions, month, today, cycleStartDay);
  const net = summary.totalIncome - summary.totalExpense;
  const breakdown = computeCategoryBreakdown(
    snapshot.transactions,
    snapshot.categoriesById,
    month,
    cycleStartDay,
  );
  const trend = computeSixMonthTrend(snapshot.transactions, month, cycleStartDay);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = breakdown.reduce<
    Array<{
      categoryId: string;
      categoryName: string;
      color: string;
      dashLength: number;
      offset: number;
    }>
  >((acc, item, idx) => {
    const prevUsed = acc.reduce((sum, seg) => sum + seg.dashLength, 0);
    const dashLength =
      summary.totalExpense > 0 ? (item.total / summary.totalExpense) * circumference : 0;
    acc.push({
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
      dashLength,
      offset: -prevUsed,
    });
    return acc;
  }, []);

  const maxTrendValue = Math.max(
    1,
    ...trend.flatMap((point) => [point.income, point.expense]),
  );

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold tracking-tight">Laporan</h1>
        <div className="no-print flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonth((m) => getPreviousMonthKey(m))}
            aria-label="Bulan sebelumnya"
            className="pressable card-surface min-h-[44px] min-w-[44px] rounded-xl text-sm font-medium"
          >
            ←
          </button>
          <span className="min-w-[116px] text-center text-xs font-semibold text-[var(--text)]">
            {formatCycleLabel(month, cycleStartDay)}
          </span>
          <button
            type="button"
            onClick={() => setMonth((m) => getNextMonthKey(m))}
            aria-label="Bulan berikutnya"
            className="pressable card-surface min-h-[44px] min-w-[44px] rounded-xl text-sm font-medium"
          >
            →
          </button>
        </div>
      </div>

      <div className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Selisih bersih · {formatCycleLabel(month, cycleStartDay)}
          </p>
          <p
            className={`tabular-nums text-lg font-semibold ${
              net >= 0 ? 'text-[var(--income)]' : 'text-[var(--expense)]'
            }`}
          >
            {formatRupiah(net, { signed: true })}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--border)] pt-3">
          <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2">
            <p className="text-xs text-[var(--text-muted)]">Pemasukan</p>
            <p className="tabular-nums mt-0.5 text-sm font-medium text-[var(--income)]">
              {formatRupiah(summary.totalIncome, { signed: true })}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2">
            <p className="text-xs text-[var(--text-muted)]">Pengeluaran</p>
            <p className="tabular-nums mt-0.5 text-sm font-medium text-[var(--expense)]">
              {formatRupiah(-summary.totalExpense, { signed: true })}
            </p>
          </div>
        </div>
      </div>

      <div className="card-surface rounded-2xl p-4 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text)]">Pengeluaran per kategori</h2>
        {breakdown.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--text-muted)]">
            Belum ada pengeluaran pada {formatCycleLabel(month, cycleStartDay)}.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-center">
              <svg
                viewBox="0 0 120 120"
                className="h-36 w-36"
                role="img"
                aria-label={`Grafik donat pengeluaran ${formatCycleLabel(month, cycleStartDay)}`}
              >
                <title>Pengeluaran per kategori {formatCycleLabel(month, cycleStartDay)}</title>
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="var(--surface-muted)"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.categoryId}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    transform="rotate(-90 60 60)"
                  />
                ))}
              </svg>
            </div>

            <ul className="space-y-2.5">
              {breakdown.map((item, idx) => {
                const color = DONUT_COLORS[idx % DONUT_COLORS.length];
                return (
                  <li key={item.categoryId} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 font-medium text-[var(--text)]">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        <CategoryIcon
                          icon={snapshot.categoriesById.get(item.categoryId)?.icon ?? '📌'}
                          className="h-3.5 w-3.5 text-[var(--text-muted)]"
                        />
                        <span className="truncate">{item.categoryName}</span>
                      </span>
                      <span className="tabular-nums shrink-0 text-[var(--text-secondary)]">
                        {formatRupiah(item.total)} ({item.sharePercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                      <div
                        className="h-full origin-left rounded-full"
                        style={{
                          width: `${Math.max(4, item.sharePercent)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <div className="card-surface rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text)]">Tren 6 bulan terakhir</h2>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--income)]" /> Masuk
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[var(--expense)]" /> Keluar
            </span>
          </div>
        </div>

        <svg
          viewBox="0 0 300 130"
          className="h-36 w-full"
          role="img"
          aria-label="Grafik tren pemasukan dan pengeluaran 6 bulan terakhir"
        >
          <title>Tren pemasukan dan pengeluaran 6 bulan terakhir</title>
          <line x1="8" y1="104" x2="292" y2="104" stroke="var(--border-strong)" strokeWidth="1" />
          {trend.map((point, idx) => {
            const groupX = 16 + idx * 46;
            const incomeHeight = Math.round((point.income / maxTrendValue) * 86);
            const expenseHeight = Math.round((point.expense / maxTrendValue) * 86);
            return (
              <g key={point.month}>
                <rect
                  x={groupX}
                  y={104 - incomeHeight}
                  width="14"
                  height={Math.max(incomeHeight, point.income > 0 ? 2 : 0)}
                  rx="3"
                  fill="var(--income)"
                />
                <rect
                  x={groupX + 17}
                  y={104 - expenseHeight}
                  width="14"
                  height={Math.max(expenseHeight, point.expense > 0 ? 2 : 0)}
                  rx="3"
                  fill="var(--expense)"
                />
                <text
                  x={groupX + 15}
                  y="120"
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {shortMonthLabel(point.month)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
