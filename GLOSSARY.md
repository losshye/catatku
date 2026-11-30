# Catatku Domain Glossary

Single source of truth for Catatku's domain vocabulary. Use these exact terms in code, tests, and architecture reviews.

- **Dompet (Wallet):** Tempat penyimpanan uang milik pengguna (`cash` Tunai, `bank` Rekening Bank, `ewallet` E-Wallet) yang memiliki `initialBalance` (bilangan bulat Rupiah) dan **Saldo Berjalan**.
- **Saldo Berjalan (Running Balance):** Saldo terkini sebuah Dompet, dihitung sebagai `initialBalance + pemasukan - pengeluaran + transfer masuk - transfer keluar`. Selalu diturunkan dari riwayat transaksi.
- **Kategori (Category):** Label klasifikasi transaksi (`expense`, `income`, atau `both`). Terdiri dari 9 kategori bawaan PRD dan kategori buatan sendiri. Kategori yang sudah dipakai transaksi/anggaran tidak boleh dihapus, hanya disembunyikan (`isHidden: true`).
- **Transaksi (Transaction):** Catatan perpindahan uang bertanggal lokal (`YYYY-MM-DD`) dengan nominal bilangan bulat Rupiah positif (`> 0`). Terdiri dari tiga jenis: `expense` (pengeluaran), `income` (pemasukan), dan `transfer`.
- **Transfer:** Perpindahan dana antar dua Dompet berbeda (`walletId !== toWalletId`, `categoryId === null`). Mengurangi Dompet asal dan menambah Dompet tujuan, tetapi **bukan** pemasukan maupun pengeluaran dan tidak memengaruhi Anggaran.
- **Anggaran (Budget):** Batas pengeluaran bulanan (`YYYY-MM`) untuk satu Kategori pengeluaran (`expense` atau `both`). Memicu status `warning` pada `>= 80%` dan `exceeded` pada `>= 100%` tanpa memblokir pencatatan transaksi.
