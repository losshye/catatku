import type { ScreenKey } from '../domain/types';

interface BottomNavProps {
  active: ScreenKey;
  onSelect: (screen: ScreenKey) => void;
}

const ITEMS: Array<{ key: ScreenKey; label: string; iconPath: string }> = [
  {
    key: 'home',
    label: 'Beranda',
    iconPath: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z',
  },
  {
    key: 'input',
    label: 'Catat',
    iconPath: 'M12 5v14M5 12h14',
  },
  {
    key: 'budget',
    label: 'Anggaran',
    iconPath: 'M4 19h16M6 15V9m6 6V5m6 10v-4',
  },
  {
    key: 'history',
    label: 'Riwayat',
    iconPath: 'M4 7h16M4 12h16M4 17h10',
  },
  {
    key: 'report',
    label: 'Laporan',
    iconPath: 'M12 3v9h9A9 9 0 1 1 12 3Z',
  },
];

export function BottomNav({ active, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 py-1">
        {ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs transition-[color,background-color,transform] duration-150 ease-out active:scale-[0.97] ${
                isActive
                  ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                  : 'font-medium text-[var(--text-muted)]'
              }`}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={isActive ? 1.8 : 1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d={item.iconPath} />
              </svg>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
