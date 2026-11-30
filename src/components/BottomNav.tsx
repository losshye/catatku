import type { ScreenKey } from '../domain/types';

interface BottomNavProps {
  active: ScreenKey;
  onSelect: (screen: ScreenKey) => void;
}

const ITEMS: Array<{ key: ScreenKey; label: string }> = [
  { key: 'home', label: 'Beranda' },
  { key: 'input', label: 'Catat' },
  { key: 'budget', label: 'Anggaran' },
  { key: 'history', label: 'Riwayat' },
];

export function BottomNav({ active, onSelect }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {ITEMS.map((item) => {
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[52px] px-2 py-2 text-xs font-medium transition-colors duration-150 ease-out ${
                isActive
                  ? 'text-[var(--accent)] font-semibold'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
