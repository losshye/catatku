# Catatku Fase 2 (P1) — Rencana Implementasi

> **Alur kerja:** TDD (tes gagal dulu → implementasi minimal → tes + lint + typecheck lolos → commit kecil) dengan gabungan **Superpowers**, **Matt (`codebase-design`)**, **Ponytail** (0 dependency baru), **ECC (`security-review`)**, dan **Caveman (`verify-and-stop`)**.

**Tujuan:** Menambahkan fitur P1 offline-first (**F9** Ekspor/Backup, **F11** Kunci PIN, **F7** Laporan & Grafik, **F8** Transaksi Berulang) tanpa mengubah [PRD.md](PRD.md) dan tanpa menambah library eksternal. **F10 (Supabase Cloud Sync)** dipisahkan ke tahap berikutnya setelah kredensial proyek Supabase siap.

**Arsitektur:** Menambah tab ke-5 **`Laporan`** pada `BottomNav` untuk F7, serta *bottom sheet* **Pengaturan** (diakses dari Beranda) untuk F8, F9, dan F11. Skema Dexie dinaikkan bersih ke `version(2)` untuk tabel `recurring` tanpa mengganggu data `version(1)`.

---

## Global Constraints

- **0 library baru:** Grafik memakai inline SVG ringan, PDF memakai `@media print`, hash PIN memakai Web Crypto API (`PBKDF2` + salt acak).
- **Aturan data tetap:** Nominal selalu bilangan bulat Rupiah (`integer`), tanggal lokal `YYYY-MM-DD`, transfer dikecualikan dari pemasukan/pengeluaran/laporan/anggaran, nol request jaringan keluar (`connect-src 'self'`).
- **Keamanan (ECC):** Sanitasi *CSV Formula Injection* (`=`, `+`, `-`, `@`, `\t`, `\r`), PIN disimpan sebagai hash PBKDF2 + salt (tidak pernah teks asli), validasi ketat saat restore JSON.

## Review Focus (Kasus Tepi Kritis P1)

1. **CSV Formula Injection (F9):** Catatan atau nama kategori yang diawali `=`, `+`, `-`, `@`, tab, atau CR harus di-prefix `'` sebelum masuk CSV agar aman dibuka di Excel/Sheets.
2. **Restore JSON rusak/float (F9):** Payload restore dengan nominal float, negatif, tanggal ilegal, atau struktur korup harus ditolak sebelum menghapus data eksisting di Dexie.
3. **PIN Hash & Constant-Time Check (F11):** PIN harus tepat 6 digit, disimpan dengan salt acak 16-byte + PBKDF2-SHA256 (100.000 iterasi), dan gagal verifikasi tidak membocorkan info hash.
4. **Tren 6 Bulan Lintas Tahun & Pengecualian Transfer (F7):** Tren 6 bulan berakhir di `2026-02` harus mencakup `2025-09` s.d. `2026-02` secara berurutan, dan transfer tidak pernah masuk grafik pengeluaran/pemasukan.
5. **Clamping Akhir Bulan pada Transaksi Berulang (F8):** Jadwal bulanan dari `2026-01-31` harus maju ke `2026-02-28` (atau `2028-02-29` di tahun kabisat), bukan melompat ke Maret; penekanan *"Catat sekarang"* mencatat transaksi + memajukan `nextDate` secara atomik.

---

### Task P1.1: F9 — Ekspor CSV, Cetak PDF, & Backup/Restore JSON
- **Files:** `src/domain/export.ts`, `src/db/backup.repo.ts`, `src/components/SettingsSheet.tsx`, `src/index.css` (`@media print`), `src/screens/HomeScreen.tsx`
- **Tests:** `tests/domain/export.test.ts`, `tests/db/backup.repo.test.ts`

### Task P1.2: F11 — Keamanan Kunci PIN (Web Crypto PBKDF2)
- **Files:** `src/domain/pin.ts`, `src/db/security.repo.ts`, `src/components/PinLockScreen.tsx`, `src/components/SettingsSheet.tsx`, `src/App.tsx`
- **Tests:** `tests/domain/pin.test.ts`, `tests/ui/pin-lock.test.tsx`

### Task P1.3: F7 — Laporan (Ringkasan Bulanan, Grafik per Kategori, Tren 6 Bulan)
- **Files:** `src/domain/report.ts`, `src/screens/ReportScreen.tsx`, `src/components/BottomNav.tsx`, `src/App.tsx`, `src/domain/types.ts`
- **Tests:** `tests/domain/report.test.ts`

### Task P1.4: F8 — Transaksi Berulang & Pengingat 1 Ketukan
- **Files:** `src/domain/types.ts`, `src/db/database.ts` (v2 `recurring`), `src/domain/recurring.ts`, `src/db/recurring.repo.ts`, `src/db/ledger.ts`, `src/components/SettingsSheet.tsx`, `src/screens/HomeScreen.tsx`
- **Tests:** `tests/domain/recurring.test.ts`, `tests/db/recurring.repo.test.ts`

### Task P1.5: Verifikasi Penuh & Audit Akhir
- **Checks:** `npm test && npm run lint && npm run typecheck && npm run build && npm run test:e2e` + security audit grep.
