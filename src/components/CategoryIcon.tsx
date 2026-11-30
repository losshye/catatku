import type { WalletType } from '../domain/types';

interface IconProps {
  icon: string;
  className?: string;
}

const PATHS: Record<string, string> = {
  // Makan
  '🍽️': 'M4 3v7a2 2 0 0 0 2 2h1v9M8 3v7M15 3v18m0-12a3 3 0 0 0 3-3V3',
  // Transportasi
  '🚌': 'M5 17h14M6 17v2m12-2v2M5 13h14M6 5h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  // Belanja
  '🛍️': 'M6 7h12l1 13H5L6 7Zm3 0V5a3 3 0 0 1 6 0v2',
  // Tagihan
  '🧾': 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6',
  // Hiburan
  '🎬': 'M4 6h16v12H4V6Zm0 4h16M8 6l2 4m4-4 2 4',
  // Kesehatan
  '🩺': 'M12 5v14M5 12h14',
  // Pendidikan
  '📚': 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22V5.5Z',
  // Gaji
  '💼': 'M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Zm5-3h6a1 1 0 0 1 1 1v2H8V6a1 1 0 0 1 1-1Z',
  // Kopi
  '☕': 'M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h2a2 2 0 0 1 0 4h-2',
  // Hadiah
  '🎁': 'M4 10h16v10H4V10Zm8 0v10M3 7h18v3H3V7Zm6 0a2 2 0 1 1 3-1.7A2 2 0 1 1 15 7',
  // Rumah
  '🏠': 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z',
  // Lainnya / default tag
  '📌': 'M4 12V5a1 1 0 0 1 1-1h7l8 8-7 7-9-7Zm4-4h.01',
  '🏷️': 'M4 12V5a1 1 0 0 1 1-1h7l8 8-7 7-9-7Zm4-4h.01',
};

export function CategoryIcon({ icon, className = 'h-4 w-4' }: IconProps) {
  const d = PATHS[icon] ?? PATHS['🏷️'];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={d} />
    </svg>
  );
}

const WALLET_PATHS: Record<WalletType, string> = {
  cash: 'M3 7h18v10H3V7Zm9 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  bank: 'M3 10h18M5 10v8m5-8v8m4-8v8m5-8v8M3 18h18M12 4 3 9h18l-9-5Z',
  ewallet: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm4 14h2',
};

export function WalletIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: WalletType;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d={WALLET_PATHS[type]} />
    </svg>
  );
}

export function TransferIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M7 7h11m0 0-3-3m3 3-3 3M17 17H6m0 0 3-3m-3 3 3 3" />
    </svg>
  );
}
