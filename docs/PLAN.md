# Catatku MVP — Rencana Implementasi

> **Untuk eksekutor:** Kerjakan berurutan per task dengan TDD (tulis tes gagal dulu → implementasi minimal → tes + lint + typecheck lolos → commit kecil). Terapkan pendekatan **ponytail**: solusi paling sederhana yang lolos kriteria penerimaan di [PRD.md](PRD.md) bagian 15 tanpa menambah fitur P1/P2 atau abstraksi berlebih.

**Tujuan:** Membangun MVP aplikasi pencatat keuangan pribadi **Catatku** berupa PWA mobile-first, offline-first, tanpa akun, untuk fitur P0 (F1–F6) dengan data tersimpan di IndexedDB perangkat.

**Arsitektur:** SPA React + TypeScript dengan 4 layar tetap (`Beranda`, `Input`, `Anggaran`, `Riwayat`) dan navigasi bawah. Semua logika bisnis murni (perhitungan saldo, transfer, persentase anggaran, filter riwayat, format Rupiah) dipisahkan di `src/domain/` agar 100% teruji cepat dengan Vitest tanpa bergantung UI, sedangkan persistensi lokal ditangani oleh Dexie di `src/db/`. Pengelolaan dompet dan kategori dilakukan lewat *bottom sheet* di dalam 4 layar tersebut.

**Tech Stack:** Vite, React, TypeScript, Tailwind CSS, Dexie, `vite-plugin-pwa`, Vitest, Testing Library, Playwright (1 alur E2E).

**Spesifikasi:** [docs/PRD.md](PRD.md) (satu-satunya sumber kebenaran; tidak diubah).

---

## Persetujuan Library Tambahan (Disetujui)

- **Runtime:**
  1. `dexie-react-hooks` — Dipakai untuk `useLiveQuery` agar seluruh layar otomatis diperbarui secara reaktif setiap kali data IndexedDB berubah.
- **Dev / Testing:**
  1. `fake-indexeddb` — Agar tes Dexie (IndexedDB) berjalan deterministik di Vitest tanpa browser asli.
  2. `jsdom` — Agar Vitest + Testing Library bisa merender komponen React saat unit/integration test.
  3. `@testing-library/user-event` & `@testing-library/jest-dom` — Untuk mensimulasikan interaksi ketukan pengguna dan asersi DOM pada tes alur UI.
  4. `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks` — Untuk menjalankan tahap `lint` standar Vite di setiap selesai fitur.

---

## Global Constraints (dari PRD & Keputusan Klarifikasi)

- **Cakupan:** Hanya P0 (F1–F6) + ringkasan bulanan di Beranda + offline PWA. Tidak ada fitur P1/P2 (grafik, PIN, berulang, ekspor, akun/sync, tabungan, scan struk, berbagi).
- **Layar:** Tepat 4 layar — `Beranda`, `Input`, `Anggaran`, `Riwayat`. Tidak ada layar onboarding terpisah; saat pertama dibuka langsung masuk Beranda dengan 1 dompet bawaan (`Tunai`, saldo awal `Rp 0`) dan 9 kategori bawaan.
- **Dompet:** Saldo awal dompet bisa diubah dari *bottom sheet* dompet.
- **Kategori:** 9 bawaan (`Makan`, `Transportasi`, `Belanja`, `Tagihan`, `Hiburan`, `Kesehatan`, `Pendidikan` = `expense`; `Gaji` = `income`; `Lainnya` = `both`). Transfer tidak memakai kategori (`categoryId: null`). Kategori yang sudah dipakai transaksi tidak bisa dihapus, hanya disembunyikan.
- **Anggaran:** Hanya untuk kategori pengeluaran (`expense` atau `both`). Disimpan per `(categoryId, month 'YYYY-MM')` tanpa auto-copy; jika bulan terpilih kosong dan bulan lalu punya anggaran, tampilkan tombol 1 ketukan **"Salin dari bulan lalu"**. Peringatan 80% dan 100% berupa indikator visual + umpan balik saat simpan transaksi; tidak memblokir transaksi.
- **Aturan Data:** Nominal selalu bilangan bulat rupiah (`integer`, tidak pernah float). Transfer bukan pemasukan maupun pengeluaran. Semua data tetap di perangkat, nol request keluar.
- **Bahasa & Format:** Bahasa Indonesia, format `Rp 1.250.000` dengan `tabular-nums`, pembeda `+` / `-` selain warna.
- **Desain (Bagian 16):** Tema terang & gelap mengikuti sistem lewat variabel CSS sejak awal, 1 warna aksen tenang, gerak `< 300ms ease-out`, patuh `prefers-reduced-motion`, area ketuk minimal `44px`.

---

## Review Focus (Kasus Tepi Kritis yang Dipin dengan Tes)

1. **Nominal ilegal:** Nilai `0`, negatif, desimal (`1000.5`), `NaN`, atau melebihi `Number.MAX_SAFE_INTEGER` harus ditolak sebelum masuk Dexie → dipin di **Task 0** & **Task 3**.
2. **Transfer ilegal & edit lintas dompet:** Transfer ke dompet yang sama (`fromWalletId === toWalletId`) harus ditolak; mengedit nominal/dompet/jenis transaksi harus merekonsiliasi saldo semua dompet terdampak tanpa selisih → dipin di **Task 1** & **Task 3**.
3. **Kategori terpakai vs tersembunyi:** Kategori yang sudah dipakai di transaksi tidak bisa dihapus (`deleteCategory` melempar error / menolak), hanya disembunyikan (`isHidden: true`); kategori tersembunyi tetap tampil namanya di riwayat dan anggaran lama, tetapi tidak muncul di input baru → dipin di **Task 2**.
4. **Batas tepat 80% / 100% & pembulatan anggaran:** Perhitungan ambang memakai perbandingan bilangan bulat (`spent * 100 >= limit * 80` dan `spent >= limit`) agar `Rp 239.999 / Rp 300.000` tidak terbulatkan naik ke 80%, `Rp 80.000 / Rp 100.000` tepat masuk `warning`, dan transfer tidak pernah dihitung sebagai pemakaian anggaran → dipin di **Task 4**.
5. **Batas tanggal lokal WIB/WITA/WIT:** Tanggal transaksi disimpan sebagai string lokal `YYYY-MM-DD` (bukan UTC ISO) agar transaksi pukul `00:00–07:00 WIB` tidak bergeser ke hari/bulan sebelumnya pada riwayat dan anggaran → dipin di **Task 0**, **Task 4**, & **Task 5**.

---

## Struktur File Target

```text
src/
  main.tsx                  # Entry point, seed DB, navigator.storage.persist()
  App.tsx                   # State navigasi 4 layar (Beranda, Input, Anggaran, Riwayat)
  index.css                 # Tailwind + variabel tema terang/gelap + tabular-nums + reduced-motion
  domain/
    types.ts                # Tipe entitas: Wallet, Category, Transaction, Budget
    money.ts                # Validasi integer rupiah & formatter Rp 1.250.000 (+ / -)
    date.ts                 # Helper tanggal lokal YYYY-MM-DD, bulan YYYY-MM, bulan sebelumnya
    wallet.ts               # Logika hitung saldo dompet & total saldo
    category.ts             # 9 kategori bawaan, filter per jenis transaksi, aturan hapus/sembunyi
    transaction.ts          # Validasi transaksi/transfer, kategori favorit, default dompet & tanggal
    budget.ts               # Hitung terpakai, sisa, status 80%/100%, salin bulan lalu
    history.ts              # Filter & kelompokkan transaksi per hari
  db/
    database.ts             # Skema Dexie (CatatkuDB) & fungsi seed awal idempoten
    wallets.repo.ts         # CRUD dompet (termasuk ubah saldo awal)
    categories.repo.ts      # CRUD & hide/unhide kategori dengan cek keterpakaian
    transactions.repo.ts    # CRUD transaksi/transfer + preferensi dompet terakhir
    budgets.repo.ts         # CRUD anggaran bulanan + salin dari bulan lalu
  components/
    BottomNav.tsx           # Navigasi 4 layar (area ketuk >= 44px)
    WalletSheet.tsx         # Bottom sheet kelola dompet & ubah saldo awal
    CategorySheet.tsx       # Bottom sheet tambah, ganti nama, sembunyikan kategori
    Keypad.tsx              # Keypad nominal besar untuk input cepat
  screens/
    HomeScreen.tsx          # Beranda: saldo dompet, sisa anggaran bulan ini, pengeluaran hari ini, 5 transaksi terbaru
    InputScreen.tsx         # Input cepat: nominal → kategori → Simpan (<= 3 ketukan)
    BudgetScreen.tsx        # Anggaran bulanan, bilah progres, badge 80%/100%, salin bulan lalu
    HistoryScreen.tsx       # Riwayat per hari, pencarian, filter, edit, hapus + batalkan
tests/
  domain/                   # Unit test logika murni (Vitest)
  db/                       # Integration test Dexie + fake-indexeddb (Vitest)
  ui/                       # Component test alur penting (Testing Library)
e2e/
  catatku.spec.ts           # 1 alur Playwright lengkap termasuk mode offline
```

---

### Task 0: Fondasi Proyek, Skema Dexie, & Utilitas Rupiah/Tanggal

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `eslint.config.js`, `index.html`
- Create: `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/components/BottomNav.tsx`
- Create: `src/domain/types.ts`, `src/domain/money.ts`, `src/domain/date.ts`
- Create: `src/db/database.ts`
- Test: `tests/domain/money.test.ts`, `tests/domain/date.test.ts`, `tests/db/database.test.ts`

**Interfaces:**
- Produces:
  - `Wallet`: `{ id: string; name: string; type: 'cash' | 'bank' | 'ewallet'; initialBalance: number; createdAt: number }`
  - `Category`: `{ id: string; name: string; icon: string; type: 'expense' | 'income' | 'both'; isDefault: boolean; isHidden: boolean; createdAt: number }`
  - `Transaction`: `{ id: string; type: 'expense' | 'income' | 'transfer'; amount: number; categoryId: string | null; walletId: string; toWalletId: string | null; date: string; note: string; createdAt: number }`
  - `Budget`: `{ id: string; categoryId: string; month: string; limitAmount: number }`
  - `assertValidRupiah(amount: number, opts?: { allowZero?: boolean; allowNegative?: boolean }): number`
  - `formatRupiah(amount: number, opts?: { signed?: boolean }): string`
  - `toLocalDateString(date?: Date): string` (`YYYY-MM-DD`), `toMonthKey(dateStr: string): string` (`YYYY-MM`), `getPreviousMonthKey(month: string): string`
  - `db: CatatkuDB`, `seedInitialData(database?: CatatkuDB): Promise<void>`

- [ ] **Step 1: Inisialisasi proyek Vite + React + TypeScript + Tailwind + Dexie + `dexie-react-hooks` + `vite-plugin-pwa` + Vitest + Testing Library + ESLint + Playwright**
  - Konfigurasi script `dev`, `build`, `test`, `lint`, `typecheck`, `test:e2e`.
  - Buat ikon PWA 192×192 px (`public/icon-192.png`) dan 512×512 px (`public/icon-512.png`) agar aplikasi bisa dipasang di layar utama.
  - Konfigurasi `vite-plugin-pwa` dengan `registerType: 'autoUpdate'`, manifest Bahasa Indonesia (`name: 'Catatku'`, `short_name: 'Catatku'`, ikon 192 & 512 px), dan precache aset statis.
- [ ] **Step 2: Tulis tes gagal untuk `money.ts`, `date.ts`, dan `seedInitialData`**
  - `money.test.ts`: format `1250000` → `'Rp 1.250.000'`; `signed: true` menghasilkan `'+Rp 50.000'` dan `'-Rp 50.000'`; tolak float (`1000.5`), `NaN`, `Infinity`, dan nilai di luar safe integer; tolak `0` / negatif kecuali diizinkan eksplisit.
  - `date.test.ts`: `toLocalDateString(new Date(2026, 10, 30, 1, 0, 0))` → `'2026-11-30'` (tidak bergeser ke tanggal 29 karena UTC); `getPreviousMonthKey('2026-01')` → `'2025-12'`.
  - `database.test.ts`: `seedInitialData` membuat tepat 1 dompet bawaan (`Tunai`, `cash`, `initialBalance: 0`) dan tepat 9 kategori bawaan, serta idempoten bila dipanggil dua kali.
- [ ] **Step 3: Jalankan tes dan pastikan gagal**
  - Run: `npm test` → Expected: FAIL (modul belum ada).
- [ ] **Step 4: Implementasi `types.ts`, `money.ts`, `date.ts`, `database.ts`, kerangka 4 layar di `App.tsx`, dan panggilan `navigator.storage.persist()` di `main.tsx`**
- [ ] **Step 5: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `chore: setup foundation, dexie schema, and rupiah/date helpers`

---

### Task 1: F4 — Dompet (Saldo Berjalan, Transfer, & Ubah Saldo Awal)

**Files:**
- Create: `src/domain/wallet.ts`, `src/db/wallets.repo.ts`, `src/components/WalletSheet.tsx`
- Modify: `src/screens/HomeScreen.tsx`
- Test: `tests/domain/wallet.test.ts`, `tests/db/wallets.repo.test.ts`

**Interfaces:**
- Consumes: `Wallet`, `Transaction`, `assertValidRupiah`, `db`
- Produces:
  - `computeWalletBalance(wallet: Wallet, transactions: Transaction[]): number`
  - `computeAllWalletBalances(wallets: Wallet[], transactions: Transaction[]): Map<string, number>`
  - `listWallets()`, `createWallet(input: { name: string; type: Wallet['type']; initialBalance: number })`, `updateWallet(id: string, patch: { name?: string; type?: Wallet['type']; initialBalance?: number })`

- [ ] **Step 1: Tulis tes gagal untuk logika saldo dompet & repo dompet**
  - `wallet.test.ts`:
    - `saldo = saldo awal + pemasukan - pengeluaran`.
    - Transfer dari dompet A ke B mengurangi A dan menambah B sebesar nominal yang sama, dan total saldo gabungan semua dompet tetap tidak berubah.
    - Mengubah `initialBalance` dompet langsung mengubah saldo berjalan dengan selisih yang sama.
    - Menolak `initialBalance` berupa float atau `NaN`.
  - `wallets.repo.test.ts`: tambah dompet (`tunai`, `bank`, `ewallet`), ubah nama & saldo awal dompet, persistensi bertahan di Dexie.
- [ ] **Step 2: Jalankan tes dan pastikan gagal**
  - Run: `npm test -- wallet` → Expected: FAIL.
- [ ] **Step 3: Implementasi `src/domain/wallet.ts` dan `src/db/wallets.repo.ts`**
- [ ] **Step 4: Implementasi `src/components/WalletSheet.tsx` dan tampilkan daftar saldo dompet di `HomeScreen.tsx`**
  - Pengguna bisa melihat semua dompet beserta saldo berjalan, menambah dompet baru, dan mengedit nama/jenis/saldo awal dompet dari *bottom sheet*.
- [ ] **Step 5: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `feat(f4): add wallets with running balance and initial balance edit`

---

### Task 2: F3 — Kategori (9 Bawaan, Buatan Sendiri, Ganti Nama, Sembunyikan)

**Files:**
- Create: `src/domain/category.ts`, `src/db/categories.repo.ts`, `src/components/CategorySheet.tsx`
- Test: `tests/domain/category.test.ts`, `tests/db/categories.repo.test.ts`

**Interfaces:**
- Consumes: `Category`, `Transaction`, `db`
- Produces:
  - `DEFAULT_CATEGORIES: ReadonlyArray<Omit<Category, 'createdAt'>>` (9 kategori bawaan PRD)
  - `filterCategoriesForTransaction(categories: Category[], txType: 'expense' | 'income', opts?: { includeHidden?: boolean }): Category[]`
  - `filterExpenseCategories(categories: Category[], opts?: { includeHidden?: boolean }): Category[]`
  - `listCategories()`, `createCategory(input: { name: string; icon: string; type: 'expense' | 'income' })`, `renameCategory(id: string, name: string)`, `setCategoryHidden(id: string, isHidden: boolean)`, `deleteCategoryIfUnused(id: string)`

- [ ] **Step 1: Tulis tes gagal untuk logika & repo kategori**
  - `category.test.ts`:
    - 9 kategori bawaan sesuai PRD (`Makan, Transportasi, Belanja, Tagihan, Hiburan, Kesehatan, Pendidikan, Gaji, Lainnya`).
    - `filterCategoriesForTransaction(..., 'expense')` mengembalikan 7 pengeluaran + `Lainnya`; `'income'` mengembalikan `Gaji` + `Lainnya`; menyembunyikan kategori menghilangkan kategori dari hasil default (`includeHidden: false`) tapi tetap ada saat `includeHidden: true`.
  - `categories.repo.test.ts`:
    - Bisa tambah kategori buatan sendiri, ganti nama, dan sembunyikan/tampilkan lagi.
    - Kategori yang **sudah dipakai** di minimal 1 transaksi **tidak bisa dihapus** (melempar error eksplisit), hanya bisa disembunyikan; kategori buatan sendiri yang belum dipakai boleh dihapus.
- [ ] **Step 2: Jalankan tes dan pastikan gagal**
  - Run: `npm test -- categor` → Expected: FAIL.
- [ ] **Step 3: Implementasi `src/domain/category.ts`, `src/db/categories.repo.ts`, dan `src/components/CategorySheet.tsx`**
- [ ] **Step 4: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `feat(f3): add default and custom categories with hide protection`

---

### Task 3: F1 & F2 — Transaksi, Input Cepat (<= 3 Ketukan), & Ringkasan Beranda

**Files:**
- Create: `src/domain/transaction.ts`, `src/db/transactions.repo.ts`, `src/components/Keypad.tsx`
- Modify: `src/screens/InputScreen.tsx`, `src/screens/HomeScreen.tsx`
- Test: `tests/domain/transaction.test.ts`, `tests/db/transactions.repo.test.ts`, `tests/ui/input-flow.test.tsx`

**Interfaces:**
- Consumes: `Wallet`, `Category`, `Transaction`, `assertValidRupiah`, `toLocalDateString`, `computeWalletBalance`, `db`
- Produces:
  - `validateTransactionInput(input: NewTransactionInput): NewTransactionInput`
  - `rankFavoriteCategories(categories: Category[], transactions: Transaction[], txType: 'expense' | 'income'): Category[]`
  - `computeMonthlySummary(transactions: Transaction[], month: string, today: string): { totalIncome: number; totalExpense: number; todayExpense: number }` (transfer dikecualikan; menerima `today: string` agar tes deterministik)
  - `addTransaction(input: NewTransactionInput): Promise<Transaction>`
  - `updateTransaction(id: string, patch: NewTransactionInput): Promise<Transaction>`
  - `deleteTransaction(id: string): Promise<Transaction | undefined>`
  - `restoreTransaction(tx: Transaction): Promise<Transaction>`
  - `getLastUsedWalletId(): string | null`, `setLastUsedWalletId(id: string): void`

- [ ] **Step 1: Tulis tes gagal untuk logika transaksi, transfer, input cepat, & ringkasan bulanan**
  - `transaction.test.ts`:
    - Tolak nominal `<= 0` atau non-integer.
    - Pemasukan/pengeluaran wajib punya `categoryId` dan `toWalletId === null`.
    - Transfer wajib punya `toWalletId !== null`, `toWalletId !== walletId`, dan `categoryId === null`.
    - `computeMonthlySummary(txs, month, today)` tidak menghitung transfer sebagai pemasukan maupun pengeluaran, dan menghitung `todayExpense` khusus tanggal `today`.
    - `rankFavoriteCategories` mengurutkan kategori yang paling sering dipakai ke posisi atas.
  - `transactions.repo.test.ts`: simpan transaksi, edit lintas dompet (memastikan saldo kedua dompet tepat), hapus & pulihkan transaksi dengan `id` dan `createdAt` asli, serta dompet terakhir tersimpan otomatis.
  - `input-flow.test.tsx` (Testing Library):
    - Alur pengeluaran selesai dalam 3 langkah (masukkan nominal lewat keypad [beberapa digit = 1 langkah] → pilih kategori → ketuk Simpan), dengan dompet dan tanggal sudah terisi otomatis.
    - Pemilih jenis (`Pengeluaran`, `Pemasukan`, `Transfer`), pemilih dompet tujuan untuk transfer, serta kontrol ubah tanggal, dompet, dan catatan berfungsi penuh.
- [ ] **Step 2: Jalankan tes dan pastikan gagal**
  - Run: `npm test -- transaction input-flow` → Expected: FAIL.
- [ ] **Step 3: Implementasi `src/domain/transaction.ts`, `src/db/transactions.repo.ts`, `src/components/Keypad.tsx`, `src/screens/InputScreen.tsx`, dan ringkasan + 5 transaksi terbaru di `src/screens/HomeScreen.tsx`**
  - `InputScreen` memiliki pemilih jenis (pengeluaran, pemasukan, transfer), pemilih dompet tujuan untuk transfer, serta kontrol ubah tanggal, dompet, dan catatan dengan nilai default terisi otomatis.
- [ ] **Step 4: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `feat(f1-f2): add transactions, quick keypad input, and home summary`

---

### Task 4: F5 — Anggaran Bulanan (80%/100% & Salin dari Bulan Lalu)

**Files:**
- Create: `src/domain/budget.ts`, `src/db/budgets.repo.ts`
- Modify: `src/screens/BudgetScreen.tsx`, `src/screens/HomeScreen.tsx`, `src/screens/InputScreen.tsx`
- Test: `tests/domain/budget.test.ts`, `tests/db/budgets.repo.test.ts`

**Interfaces:**
- Consumes: `Budget`, `Category`, `Transaction`, `assertValidRupiah`, `toMonthKey`, `getPreviousMonthKey`, `db`
- Produces:
  - `BudgetStatus = 'normal' | 'warning' | 'exceeded'`
  - `BudgetProgress`: `{ budget: Budget; spent: number; remaining: number; percent: number; status: BudgetStatus }`
  - `computeBudgetProgress(budget: Budget, transactions: Transaction[]): BudgetProgress`
  - `computeTotalRemainingBudget(progressList: BudgetProgress[]): number`
  - `listBudgetsByMonth(month: string): Promise<Budget[]>`
  - `upsertBudget(input: { categoryId: string; month: string; limitAmount: number }): Promise<Budget>`
  - `deleteBudget(id: string): Promise<void>`
  - `copyBudgetsFromPreviousMonth(targetMonth: string): Promise<Budget[]>`

- [ ] **Step 1: Tulis tes gagal untuk logika & repo anggaran**
  - `budget.test.ts`:
    - Hanya menghitung transaksi `type === 'expense'` di bulan `month` dan `categoryId` yang sama; transfer & pemasukan diabaikan.
    - Batas tepat 80%: `80_000 / 100_000` → `'warning'`, `239_999 / 300_000` → `'normal'`, `100_000 / 100_000` dan `120_000 / 100_000` → `'exceeded'`.
    - `remaining` bisa negatif saat melebihi batas (anggaran tidak memblokir transaksi).
    - Menolak pembuatan anggaran untuk kategori `type === 'income'` atau `limitAmount <= 0` / float.
  - `budgets.repo.test.ts`: upsert anggaran per `(categoryId, month)`, dan `copyBudgetsFromPreviousMonth('2026-12')` menyalin semua anggaran `'2026-11'` ke `'2026-12'` tanpa menimpa jika bulan target sudah punya anggaran.
- [ ] **Step 2: Jalankan tes dan pastikan gagal**
  - Run: `npm test -- budget` → Expected: FAIL.
- [ ] **Step 3: Implementasi `src/domain/budget.ts`, `src/db/budgets.repo.ts`, dan `src/screens/BudgetScreen.tsx`**
  - Tampilkan bilah progres, badge peringatan 80% & 100%, pemilih bulan, tombol 1 ketukan **"Salin dari bulan lalu"** saat bulan terpilih kosong dan bulan sebelumnya ada anggaran.
  - Hubungkan sisa anggaran bulan ini ke `HomeScreen.tsx` dan umpan balik peringatan 80%/100% setelah simpan pengeluaran di `InputScreen.tsx`.
- [ ] **Step 4: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `feat(f5): add monthly category budgets with 80/100 warnings and copy previous month`

---

### Task 5: F6 — Riwayat, Pencarian, Filter, Edit, & Hapus dengan Batalkan

**Files:**
- Create: `src/domain/history.ts`
- Modify: `src/screens/HistoryScreen.tsx`, `src/screens/HomeScreen.tsx`
- Test: `tests/domain/history.test.ts`, `tests/ui/history-flow.test.tsx`

**Interfaces:**
- Consumes: `Transaction`, `Category`, `Wallet`, `updateTransaction`, `deleteTransaction`, `restoreTransaction`
- Produces:
  - `HistoryFilter`: `{ query?: string; startDate?: string; endDate?: string; categoryId?: string; walletId?: string }`
  - `DayGroup`: `{ date: string; totalExpense: number; totalIncome: number; items: Transaction[] }`
  - `filterAndGroupTransactions(transactions: Transaction[], filter: HistoryFilter, categoriesById: Map<string, Category>): DayGroup[]`

- [ ] **Step 1: Tulis tes gagal untuk logika filter/grup & alur hapus-batalkan**
  - `history.test.ts`:
    - Mengelompokkan transaksi per hari (`YYYY-MM-DD`) terurut terbaru; filter tanggal (`startDate`/`endDate`), kategori, dompet (termasuk transfer yang melibatkan dompet sebagai asal atau tujuan), dan pencarian teks di catatan atau nama kategori.
    - Total harian di `DayGroup` tidak memasukkan transfer sebagai pemasukan/pengeluaran.
  - `history-flow.test.tsx` (Testing Library): menghapus transaksi menampilkan bar **"Batalkan"** (undo); mengetuk **Batalkan** memanggil `restoreTransaction` sehingga transaksi kembali dengan `id` dan `createdAt` asli (urutan riwayat tidak berubah) dan saldo dompet kembali semula; edit transaksi memperbarui daftar & saldo.
- [ ] **Step 2: Jalankan tes dan pastikan gagal**
  - Run: `npm test -- history` → Expected: FAIL.
- [ ] **Step 3: Implementasi `src/domain/history.ts` dan `src/screens/HistoryScreen.tsx`**
  - Dukung ketuk kategori dari Beranda untuk langsung membuka Riwayat terfilter kategori tersebut (PRD Bagian 8).
- [ ] **Step 4: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck` → Expected: PASS.
  - Commit: `feat(f6): add grouped history, search, filters, edit, and undo delete`

---

### Task 6: Poles Tampilan & Aksesibilitas (PRD Bagian 16 — `taste` + `emil-design-eng`)

**Files:**
- Modify: `src/index.css`, `src/components/BottomNav.tsx`, `src/components/Keypad.tsx`, `src/components/WalletSheet.tsx`, `src/components/CategorySheet.tsx`
- Modify: `src/screens/HomeScreen.tsx`, `src/screens/InputScreen.tsx`, `src/screens/BudgetScreen.tsx`, `src/screens/HistoryScreen.tsx`

- [ ] **Step 1: Terapkan sistem token warna terang/gelap (`prefers-color-scheme`) dan tipografi angka (`tabular-nums`)**
  - Satu warna aksen tenang, latar bersih tanpa gradien ungu atau bayangan berlebihan.
  - Pastikan semua angka memakai `font-variant-numeric: tabular-nums` dan pemasukan/pengeluaran memakai `+` / `-` selain warna.
- [ ] **Step 2: Terapkan umpan balik gerak & ergonomi sentuhan**
  - Semua transisi `< 300ms` dengan `ease-out`, efek tekan ringan pada keypad dan tombol Simpan, bungkus animasi dengan `@media (prefers-reduced-motion: reduce)`.
  - Pastikan semua tombol interaktif minimal `44px × 44px` dengan aksi utama di jangkauan ibu jari (bawah layar).
- [ ] **Step 3: Audit aksesibilitas dasar**
  - Label `aria-label` untuk tombol ikon, `role="status"` untuk toast peringatan anggaran & undo hapus, kontras teks minimal AA.
- [ ] **Step 4: Verifikasi & commit**
  - Run: `npm test && npm run lint && npm run typecheck && npm run build` → Expected: PASS.
  - Commit: `style: polish mobile-first UI, dark mode tokens, motion, and accessibility`

---

### Task 7: Verifikasi Offline PWA, 1 Alur E2E Playwright, & Audit Akhir

**Files:**
- Create: `playwright.config.ts`, `e2e/catatku.spec.ts`
- Modify: `vite.config.ts` (jika perlu penyempurnaan caching offline)

- [ ] **Step 1: Tulis 1 alur E2E Playwright (`e2e/catatku.spec.ts`)**
  - Jalankan terhadap `vite preview` (build produksi PWA) di viewport mobile (`390×844`):
    1. Tambah dompet baru dengan saldo awal + ubah saldo awal dompet `Tunai`.
    2. Buat anggaran bulan ini untuk kategori `Makan`.
    3. Catat pengeluaran `Makan` lewat keypad dalam 3 ketukan (nominal → kategori → Simpan) hingga melewati 80% lalu 100%, verifikasi peringatan muncul dan transaksi tidak diblokir.
    4. Catat transfer antar dompet dan verifikasi saldo kedua dompet serta ringkasan pengeluaran tidak berubah.
    5. Aktifkan mode offline (`context.setOffline(true)`), muat ulang halaman, pastikan seluruh data bertahan, lalu catat 1 transaksi baru saat offline dan verifikasi muncul di Riwayat + filter bekerja.
- [ ] **Step 2: Verifikasi Lighthouse Mobile (PRD Bagian 15)**
  - Jalankan audit Lighthouse mobile terhadap build produksi (`vite preview`): pastikan skor Performance `>= 90` dan muat pertama (FCP/LCP) `< 2 detik` pada simulasi 4G, serta manifest & ikon PWA 192/512 px valid untuk pemasangan.
- [ ] **Step 3: Jalankan seluruh suite verifikasi**
  - Run: `npm test && npm run lint && npm run typecheck && npm run build && npm run test:e2e` → Expected: semua PASS.
- [ ] **Step 4: Review akhir kode & keamanan (tanpa P1/P2, nol panggilan jaringan keluar, nominal selalu integer)**
- [ ] **Step 5: Commit akhir**
  - Commit: `test(e2e): add offline PWA Playwright flow and final verification`
