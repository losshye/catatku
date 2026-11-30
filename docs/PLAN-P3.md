# Rencana Implementasi Peningkatan Produk (Fitur 1–5 Riset)

Referensi riset: `docs/RESEARCH-FINANCE-APPS.md`.  
Skill aktif: **Superpowers** (`writing-plans`, `test-driven-development`, `verification-before-completion`), **ECC** (`security-review`), **Ponytail** (`ponytail`, `ponytail-audit`, `ponytail-review`).

## Urutan Eksekusi (TDD + Commit Kecil Berurutan)
1. **Fitur 1 — Siklus Anggaran Kustom (`cycleStartDay` 1–28):**
   - `src/domain/date.ts`: `getCycleMonthKey(dateStr, startDay)` & `getCycleDateRange(cycleMonth, startDay)`.
   - `src/db/settings.repo.ts`: `getCycleStartDay()`, `setCycleStartDay(day)`.
   - Integrasi ke `transaction.ts`, `budget.ts`, `report.ts`, `ledger.ts`, `HomeScreen.tsx`, `BudgetScreen.tsx`, `ReportScreen.tsx`, `SettingsSheet.tsx`.
2. **Fitur 2 — Biaya Admin Transfer:**
   - `src/db/transactions.repo.ts`: `adminFee` opsional pada `addTransaction` (menulis `transfer` + `expense` biaya admin secara atomik, kompatibel brankas AES-GCM).
   - `src/screens/InputScreen.tsx`: input + chip preset `Gratis / 1.000 / 2.500 / 6.500` saat mode `Transfer`.
3. **Skema Dexie `version(5)` + Fitur 3 & 4:**
   - `src/domain/types.ts`, `src/db/database.ts`, `src/db/vault.ts`, `src/domain/export.ts`, `src/db/backup.repo.ts`, `src/db/security.repo.ts`: tambah tabel `bookmarks` & `debts` sekali gus pada `version(5)`.
   - **Fitur 3 — Bookmark Transaksi Cepat:** `src/db/bookmarks.repo.ts`, chip bookmark 1-ketuk di `InputScreen.tsx`, dan tombol *Jadikan Bookmark* di `EditTransactionSheet.tsx`.
   - **Fitur 4 — Catatan Hutang & Patungan:** `src/domain/debt.ts`, `src/db/debts.repo.ts`, tab segmen ke-3 `Hutang` di `BudgetScreen.tsx`.
4. **Fitur 5 — Split Transaksi Multi-Kategori:**
   - `src/domain/transaction.ts`, `src/domain/budget.ts`, `src/domain/report.ts`: dukungan `splits?: TransactionSplit[]` dengan invarian `sum(splits) === amount`.
   - `src/screens/InputScreen.tsx`: toggle opsional `+ Bagi Kategori` tanpa mengganggu alur cepat 3 langkah bawaan.
5. **Audit Akhir (`ponytail-audit`, `ecc:security-review`, verifikasi penuh).**
