# Catatku

Aplikasi pencatat keuangan pribadi **mobile-first** dan **offline-first** (PWA) untuk mencatat pemasukan, pengeluaran, transfer antar dompet, dan anggaran bulanan dalam Rupiah — tanpa akun dan tanpa mengirim data ke server mana pun.

## Fitur MVP (P0)

- **Input Cepat (F1 & F2):** Catat pengeluaran dalam 3 langkah (nominal di keypad besar → pilih kategori → Simpan) dengan dompet terakhir dan tanggal lokal terisi otomatis. Mendukung pemasukan, pengeluaran, dan transfer antar dompet.
- **Kategori (F3):** 9 kategori bawaan (`Makan`, `Transportasi`, `Belanja`, `Tagihan`, `Hiburan`, `Kesehatan`, `Pendidikan`, `Gaji`, `Lainnya`), tambah kategori buatan sendiri, ganti nama, dan sembunyikan. Kategori yang sudah dipakai transaksi tidak bisa dihapus.
- **Dompet (F4):** Pisahkan saldo `Tunai`, `Rekening Bank`, dan `E-Wallet`. Saldo awal bisa diubah kapan saja; saldo berjalan selalu dihitung dari riwayat transaksi. Transfer antar dompet tidak dihitung sebagai pemasukan maupun pengeluaran.
- **Anggaran Bulanan (F5):** Batas bulanan per kategori pengeluaran dengan bilah progres, peringatan otomatis pada 80% dan 100% (tanpa memblokir transaksi), serta tombol satu ketukan **"Salin dari bulan lalu"**.
- **Riwayat & Pencarian (F6):** Dikelompokkan per hari, dilengkapi pencarian teks, filter tanggal/kategori/dompet, ubah transaksi, dan hapus dengan tombol **Batalkan** (*undo*) yang mengembalikan transaksi ke posisi semula.
- **Offline-First PWA:** Semua data tersimpan di IndexedDB perangkat (Dexie) dengan Service Worker precaching dan `Content-Security-Policy` ketat (`connect-src 'self'`).

## Aturan Data

- Seluruh nominal disimpan sebagai **bilangan bulat Rupiah** (*safe integer*), tidak pernah float.
- Tanggal disimpan dalam format lokal `YYYY-MM-DD` agar tidak bergeser saat tengah malam WIB/WITA/WIT.
- Tidak ada panggilan jaringan keluar; 100% data tetap di perangkat pengguna.

## Tech Stack

- **UI:** React 19, TypeScript, Tailwind CSS v4
- **Build & PWA:** Vite 6, `vite-plugin-pwa`
- **Data Lokal:** Dexie (IndexedDB), `dexie-react-hooks`
- **Pengujian:** Vitest, Testing Library, Playwright (E2E offline)

## Menjalankan Secara Lokal

Prasyarat: Node.js 20+ dan npm.

```bash
npm install
npm run dev
```

Buka `http://localhost:5173` di browser.

### Build & Preview Produksi (PWA)

```bash
npm run build
npm run preview
```

### Tes & Verifikasi

```bash
npm test              # Unit & integration test (Vitest + fake-indexeddb)
npm run lint          # ESLint
npm run typecheck     # TypeScript strict check
npm run test:e2e      # Alur E2E Playwright termasuk mode offline
```

*(Untuk pertama kali menjalankan Playwright di mesin baru: `npx playwright install chromium`.)*

## Memasang Offline di HP

Karena Service Worker PWA membutuhkan **HTTPS**, deploy folder `dist/` ke hosting statis (misalnya Vercel, Netlify, atau Cloudflare Pages), lalu:

- **Android (Chrome):** buka URL → menu `⋮` → **Install app / Tambahkan ke layar utama**.
- **iOS (Safari):** buka URL → tombol **Share** → **Add to Home Screen**.

Setelah terpasang dan dibuka sekali, aplikasi dapat digunakan penuh dalam mode pesawat (*offline*).

## Struktur Proyek

```text
docs/
  PRD.md              # Sumber kebenaran spesifikasi produk
  PLAN.md             # Rencana implementasi bertahap
GLOSSARY.md           # Glosarium istilah domain Catatku
src/
  domain/             # Logika bisnis murni (rupiah, tanggal, saldo, anggaran, riwayat)
  db/                 # Skema Dexie, repository, dan ledger read-model
  hooks/              # Adapter reaktif useLiveQuery
  components/         # BottomNav, BottomSheet, Keypad, TransactionRow, ikon SVG
  screens/            # 4 layar MVP: Home, Input, Budget, History
tests/                # Tes domain, repo Dexie, dan alur UI
e2e/                  # Tes E2E offline PWA (Playwright)
```

## Lisensi

[MIT](LICENSE)
