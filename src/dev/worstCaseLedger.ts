import type { LedgerSnapshot } from '../db/ledger';
import { toLocalDateString } from '../domain/date';
import type {
  Budget,
  Category,
  DebtRecord,
  RecurringRule,
  SavingsGoal,
  Transaction,
  TransactionBookmark,
  Wallet,
} from '../domain/types';

export type DevDatasetMode = 'demo' | 'worst' | 'empty' | 'one' | 'many';

export const DEV_DATA_CHANGED_EVENT = 'catatku:dev-data-changed';

export function getDevDatasetMode(): DevDatasetMode {
  if (!import.meta.env.DEV || typeof window === 'undefined') return 'demo';
  const param = new URLSearchParams(window.location.search).get('data');
  if (param === 'worst' || param === 'empty' || param === 'one' || param === 'many') {
    return param;
  }
  return 'demo';
}

export function setDevDatasetMode(mode: DevDatasetMode): void {
  if (!import.meta.env.DEV || typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (mode === 'demo') {
    url.searchParams.delete('data');
  } else {
    url.searchParams.set('data', mode);
  }
  window.history.replaceState({}, '', url.toString());
  window.dispatchEvent(new Event(DEV_DATA_CHANGED_EVENT));
}

function buildSnapshot(parts: {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring?: RecurringRule[];
  savingsGoals?: SavingsGoal[];
  bookmarks?: TransactionBookmark[];
  debts?: DebtRecord[];
}): LedgerSnapshot {
  const walletsById = new Map(parts.wallets.map((w) => [w.id, w]));
  const categoriesById = new Map(parts.categories.map((c) => [c.id, c]));
  const balances = new Map<string, number>(parts.wallets.map((w) => [w.id, w.initialBalance]));

  for (const tx of parts.transactions) {
    if (tx.type === 'expense') {
      balances.set(tx.walletId, (balances.get(tx.walletId) ?? 0) - tx.amount);
    } else if (tx.type === 'income') {
      balances.set(tx.walletId, (balances.get(tx.walletId) ?? 0) + tx.amount);
    } else if (tx.type === 'transfer') {
      balances.set(tx.walletId, (balances.get(tx.walletId) ?? 0) - tx.amount);
      if (tx.toWalletId) {
        balances.set(tx.toWalletId, (balances.get(tx.toWalletId) ?? 0) + tx.amount);
      }
    }
  }

  let totalBalance = 0;
  for (const bal of balances.values()) totalBalance += bal;

  return {
    wallets: parts.wallets,
    categories: parts.categories,
    transactions: parts.transactions,
    budgets: parts.budgets,
    recurring: parts.recurring ?? [],
    savingsGoals: parts.savingsGoals ?? [],
    bookmarks: parts.bookmarks ?? [],
    debts: parts.debts ?? [],
    walletsById,
    categoriesById,
    balances,
    totalBalance,
  };
}

const BASE_CATEGORIES: Category[] = [
  { id: 'cat-makan', name: 'Makan', icon: 'utensils', type: 'expense', isDefault: true, isHidden: false, createdAt: 1 },
  { id: 'cat-transport', name: 'Transportasi & Parkir Bandara Internasional', icon: 'car', type: 'expense', isDefault: true, isHidden: false, createdAt: 2 },
  { id: 'cat-belanja', name: 'Belanja Bulanan Rumah Tangga', icon: 'shopping-bag', type: 'expense', isDefault: true, isHidden: false, createdAt: 3 },
  { id: 'cat-gaji', name: 'Gaji', icon: 'briefcase', type: 'income', isDefault: true, isHidden: false, createdAt: 4 },
];

export function getDevDatasetSnapshot(mode: Exclude<DevDatasetMode, 'demo'>): LedgerSnapshot {
  const today = toLocalDateString();
  const month = today.slice(0, 7);

  if (mode === 'empty') {
    return buildSnapshot({
      wallets: [{ id: 'w-1', name: 'Tunai', type: 'cash', initialBalance: 0, createdAt: 1 }],
      categories: BASE_CATEGORIES,
      transactions: [],
      budgets: [],
    });
  }

  if (mode === 'one') {
    return buildSnapshot({
      wallets: [{ id: 'w-1', name: 'Tunai', type: 'cash', initialBalance: 100_000, createdAt: 1 }],
      categories: BASE_CATEGORIES,
      transactions: [
        {
          id: 'tx-1',
          type: 'expense',
          amount: 15_000,
          categoryId: 'cat-makan',
          walletId: 'w-1',
          toWalletId: null,
          date: today,
          note: 'Sarapan',
          createdAt: Date.now(),
        },
      ],
      budgets: [{ id: 'b-1', categoryId: 'cat-makan', month, limitAmount: 500_000 }],
      bookmarks: [
        {
          id: 'bm-1',
          label: 'Kopi',
          type: 'expense',
          amount: 18_000,
          categoryId: 'cat-makan',
          walletId: 'w-1',
          toWalletId: null,
          note: 'Kopi pagi',
          createdAt: Date.now(),
        },
      ],
      debts: [
        {
          id: 'd-1',
          personName: 'Budi',
          direction: 'lent',
          totalAmount: 50_000,
          paidAmount: 0,
          dueDate: null,
          note: 'Patungan makan',
          createdAt: Date.now(),
        },
      ],
    });
  }

  if (mode === 'many') {
    const wallets: Wallet[] = [
      { id: 'w-1', name: 'BCA', type: 'bank', initialBalance: 25_000_000, createdAt: 1 },
      { id: 'w-2', name: 'Tunai', type: 'cash', initialBalance: 1_500_000, createdAt: 2 },
    ];
    const transactions: Transaction[] = Array.from({ length: 1000 }, (_, i) => {
      const dayOffset = Math.floor(i / 18);
      const d = new Date();
      d.setDate(d.getDate() - dayOffset);
      return {
        id: `tx-many-${i}`,
        type: i % 10 === 0 ? 'income' : 'expense',
        amount: 12_500 + (i % 50) * 1_000,
        categoryId: i % 10 === 0 ? 'cat-gaji' : BASE_CATEGORIES[i % 3].id,
        walletId: i % 2 === 0 ? 'w-1' : 'w-2',
        toWalletId: null,
        date: toLocalDateString(d),
        note: `Transaksi uji performa #${i + 1}`,
        createdAt: Date.now() - i * 1000,
      };
    });
    return buildSnapshot({
      wallets,
      categories: BASE_CATEGORIES,
      transactions,
      budgets: [{ id: 'b-1', categoryId: 'cat-makan', month, limitAmount: 2_000_000 }],
    });
  }

  // 'worst'
  const wallets: Wallet[] = [
    {
      id: 'w-long',
      name: 'Rekening Tabungan Bersama Pendidikan Anak (BCA)',
      type: 'bank',
      initialBalance: 1_250_450_000,
      createdAt: 1,
    },
    {
      id: 'w-minus',
      name: 'Dompet Harian Tunai & Receh',
      type: 'cash',
      initialBalance: 5_000,
      createdAt: 2,
    },
    { id: 'w-short', name: 'J', type: 'ewallet', initialBalance: 0, createdAt: 3 },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx-w1',
      type: 'expense',
      amount: 99_999_999,
      categoryId: 'cat-transport',
      walletId: 'w-long',
      toWalletId: null,
      date: today,
      note: 'Aleksandra Wiśniewska-Kowalczyk — Pembayaran Konsultasi & Reimburse Tiket Pesawat Pulang Pergi',
      createdAt: Date.now(),
    },
    {
      id: 'tx-w2',
      type: 'expense',
      amount: 50_000,
      categoryId: 'cat-makan',
      walletId: 'w-minus',
      toWalletId: null,
      date: today,
      note: 'Đặng Thị Ngọc Hân · <script>alert(1)</script> &amp; **bold**',
      createdAt: Date.now() - 1000,
      splits: [
        { categoryId: 'cat-makan', amount: 30_000 },
        { categoryId: 'cat-belanja', amount: 20_000 },
      ],
    },
    {
      id: 'tx-w3',
      type: 'income',
      amount: 1,
      categoryId: 'cat-gaji',
      walletId: 'w-short',
      toWalletId: null,
      date: today,
      note: '👩🏽‍💻 Priya',
      createdAt: Date.now() - 2000,
    },
  ];

  return buildSnapshot({
    wallets,
    categories: BASE_CATEGORIES,
    transactions,
    budgets: [
      { id: 'b-w1', categoryId: 'cat-transport', month, limitAmount: 10_000_000 }, // exceeded (>100%)
      { id: 'b-w2', categoryId: 'cat-makan', month, limitAmount: 35_000 }, // warning (85%)
      { id: 'b-w3', categoryId: 'cat-belanja', month, limitAmount: 5_000_000 }, // low
    ],
    bookmarks: [
      {
        id: 'bm-w1',
        label: 'Kopi Susu Gula Aren Oatmilk Extra Shot',
        type: 'expense',
        amount: 42_000,
        categoryId: 'cat-makan',
        walletId: 'w-long',
        toWalletId: null,
        note: 'Kopi harian',
        createdAt: Date.now(),
      },
      {
        id: 'bm-w2',
        label: 'Tagihan Internet Fiber Optik 100Mbps',
        type: 'expense',
        amount: 450_000,
        categoryId: 'cat-belanja',
        walletId: 'w-long',
        toWalletId: null,
        note: 'Internet bulanan',
        createdAt: Date.now() - 1000,
      },
    ],
    debts: [
      {
        id: 'd-w1',
        personName: 'Aleksandra Wiśniewska-Kowalczyk',
        direction: 'lent',
        totalAmount: 15_750_000,
        paidAmount: 3_250_000,
        dueDate: null,
        note: 'Patungan sewa villa liburan akhir tahun bersama 12 orang & biaya katering',
        createdAt: Date.now(),
      },
      {
        id: 'd-w2',
        personName: 'Đặng Thị Ngọc Hân',
        direction: 'borrowed',
        totalAmount: 250_000,
        paidAmount: 250_000,
        dueDate: null,
        note: 'Talangan parkir bandara',
        createdAt: Date.now() - 1000,
      },
      {
        id: 'd-w3',
        personName: 'J',
        direction: 'lent',
        totalAmount: 10_000,
        paidAmount: 0,
        dueDate: null,
        note: '',
        createdAt: Date.now() - 2000,
      },
    ],
  });
}
