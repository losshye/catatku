interface KeypadProps {
  value: string;
  onChange: (next: string) => void;
}

const MAX_DIGITS = 12;

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', '⌫'];

export function Keypad({ value, onChange }: KeypadProps) {
  function handleKey(key: string) {
    if (key === '⌫') {
      onChange(value.slice(0, -1));
      return;
    }

    const base = value === '0' ? '' : value;
    const candidate = `${base}${key}`;
    if (candidate.length > MAX_DIGITS) return;
    if (/^0+$/.test(candidate)) {
      onChange('');
      return;
    }
    onChange(candidate);
  }

  return (
    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Keypad nominal">
      {KEYS.map((key) => (
        <button
          key={key}
          type="button"
          onClick={() => handleKey(key)}
          aria-label={key === '⌫' ? 'Hapus digit' : key}
          className="tabular-nums min-h-[52px] rounded-xl border border-[var(--border)] bg-[var(--surface)] text-lg font-semibold transition-transform duration-100 ease-out active:scale-[0.97]"
        >
          {key}
        </button>
      ))}
    </div>
  );
}
