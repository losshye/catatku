# Rencana Implementasi Fase 3 — P2 Offline-First (Catatku)

Sumber kebenaran: `docs/PRD.md` (tidak dimodifikasi).  
Keputusan pengguna: **0 library baru**, **100% offline-first**, urutan **F12 → F13 → F14**.

## Keputusan Desain
1. **F12 (Tujuan Tabungan):** Progres dicatat langsung pada target tabungan (terpisah dari saldo dompet agar tidak dobel hitung). Ditempatkan pada layar `BudgetScreen` melalui switcher segmen **Anggaran | Tabungan** sehingga navigasi bawah tetap 5 tab.
2. **F13 (Scan Struk):** Sheet **Scan Struk** dari `InputScreen` dengan pilihan foto kamera/galeri (preview lokal, tidak diunggah ke server) + parser teks struk lokal Bahasa Indonesia/Inggris (ekstrak total Rupiah, tanggal, dan nama toko) yang langsung mengisi nominal, tanggal, dan catatan ke form transaksi.
3. **F14 (Catatan Bersama):** Ekspor paket berbagi JSON untuk 1 dompet + transaksinya (lewat Web Share API dengan fallback unduh file) dan impor-gabung (*merge*) paket pasangan secara aman dengan deduplikasi `id` tanpa menimpa data lokal lain.

## Daftar Tugas (TDD + Commit Kecil)
- **Task P2.1 — F12 Tujuan Tabungan:**
  - Tambah tipe `SavingsGoal` di `src/domain/types.ts` dan Dexie `version(3)` (`savingsGoals: 'id, targetDate, createdAt'`).
  - Domain murni `src/domain/savings.ts` (`computeSavingsProgress`, `validateSavingsGoalInput`) + test `tests/domain/savings.test.ts`.
  - Repo `src/db/savings.repo.ts` (`createSavingsGoal`, `contributeSavingsGoal`, `deleteSavingsGoal`) + test `tests/db/savings.repo.test.ts`.
  - Integrasi ke `LedgerSnapshot`, `useLedgerSnapshot`, `export.ts` (backup/restore), `security.repo.ts` (reset lokal), dan switcher **Anggaran | Tabungan** di `src/screens/BudgetScreen.tsx`.
- **Task P2.2 — F13 Scan Struk:**
  - Domain murni `src/domain/receipt.ts` (`parseReceiptText`) untuk mengekstrak nominal total Rupiah (prioritas baris `GRAND TOTAL` / `TOTAL` / `JUMLAH`, hindari `TUNAI`/`KEMBALI`/`SUBTOTAL` jika ada `TOTAL`), tanggal (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD Bulan YYYY`), dan nama merchant (baris pertama non-angka) + test `tests/domain/receipt.test.ts`.
  - Komponen `src/components/ReceiptScanSheet.tsx` (kamera/foto preview + input/tempel teks struk + hasil deteksi siap 1 ketuk **Gunakan ke transaksi**) dan tombol **Scan struk** di `src/screens/InputScreen.tsx`.
- **Task P2.3 — F14 Catatan Bersama (Paket Berbagi Offline):**
  - Domain murni `src/domain/sharedPack.ts` (`serializeSharedWalletPack`, `parseSharedWalletPack`) dengan validasi ketat integer Rupiah & schema + test `tests/domain/sharedPack.test.ts`.
  - Repo `src/db/sharedPack.repo.ts` (`mergeSharedWalletPack` — deduplikasi `id` transaksi, tambah dompet & kategori baru bila belum ada, tanpa menghapus data lokal yang ada) + test `tests/db/sharedPack.repo.test.ts`.
  - UI **Catatan Bersama** di `src/components/SettingsSheet.tsx` (pilih dompet → **Bagikan paket** via `navigator.share` / unduh JSON, dan **Impor paket pasangan** dengan preview sebelum merge).
- **Task P2.4 — Verifikasi Penuh & Audit Keamanan:**
  - `npm test && npm run lint && npm run typecheck && npm run build && npm run test:e2e`.
  - Audit grep keamanan ECC + pastikan `docs/PRD.md` tidak berubah.
