import type { ReactNode } from 'react';
import type { TransactionRowModel } from '../domain/transactionRow';
import { CategoryIcon, TransferIcon } from './CategoryIcon';

interface TransactionRowProps {
  model: TransactionRowModel;
  onClick?: () => void;
  actions?: ReactNode;
}

const TONE_CLASS: Record<TransactionRowModel['tone'], string> = {
  income: 'text-[var(--income)]',
  expense: 'text-[var(--expense)]',
  neutral: 'text-[var(--text)]',
};

export function TransactionRow({ model, onClick, actions }: TransactionRowProps) {
  const content = (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-muted)]">
          {model.iconType === 'transfer' ? (
            <TransferIcon />
          ) : (
            <CategoryIcon icon={model.icon} />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{model.title}</p>
          <p className="truncate text-xs text-[var(--text-muted)]">{model.subtitle}</p>
        </div>
      </div>
      <span className={`tabular-nums shrink-0 text-sm font-semibold ${TONE_CLASS[model.tone]}`}>
        {model.amountText}
      </span>
    </div>
  );

  if (onClick && !actions) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="pressable card-surface flex min-h-[60px] w-full items-center rounded-2xl px-3.5 py-2.5 text-left hover:border-[var(--border-strong)]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="card-surface rounded-2xl px-3.5 py-3">
      {content}
      {actions && (
        <div className="mt-2.5 flex justify-end gap-2 border-t border-[var(--border)] pt-2">
          {actions}
        </div>
      )}
    </div>
  );
}
