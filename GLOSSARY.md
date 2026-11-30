# Catatku Domain Glossary

Single source of truth for Catatku's domain vocabulary. Use these exact terms in code, tests, and architecture reviews.

- **Dompet (Wallet):** Tempat penyimpanan uang milik pengguna (`cash` Tunai, `bank` Rekening Bank, `ewallet` E-Wallet) yang memiliki `initialBalance` (bilangan bulat Rupiah) dan **Saldo Berjalan**.
- **Saldo Berjalan (Running Balance):** Saldo terkini sebuah Dompet, dihitung sebagai `initialBalance + pemasukan - pengeluaran + transfer masuk - transfer keluar`. Selalu diturunkan dari riwayat transaksi.
- **Kategori (Category):** Label klasifikasi transaksi (`expense`, `income`, atau `both`). Terdiri dari 9 kategori bawaan PRD dan kategori buatan sendiri. Kategori yang sudah dipakai transaksi/anggaran tidak boleh dihapus, hanya disembunyikan (`isHidden: true`).
- **Transaksi (Transaction):** Catatan perpindahan uang bertanggal lokal (`YYYY-MM-DD`) dengan nominal bilangan bulat Rupiah positif (`> 0`). Terdiri dari tiga jenis: `expense` (pengeluaran), `income` (pemasukan), dan `transfer`.
- **Transfer:** Perpindahan dana antar dua Dompet berbeda (`walletId !== toWalletId`, `categoryId === null`). Mengurangi Dompet asal dan menambah Dompet tujuan, tetapi **bukan** pemasukan maupun pengeluaran dan tidak memengaruhi Anggaran.
- **Anggaran (Budget):** Batas pengeluaran bulanan (`YYYY-MM`) untuk satu Kategori pengeluaran (`expense` atau `both`). Memicu status `warning` pada `>= 80%` dan `exceeded` pada `>= 100%` tanpa memblokir pencatatan transaksi.
- **Transaksi Berulang (Recurring Rule):** Templat transaksi (`expense` atau `income`) dengan frekuensi (`daily`, `weekly`, `monthly`) dan tanggal jatuh tempo berikutnya (`nextDate`). Memunculkan pengingat 1 ketukan *"Catat sekarang"* saat jatuh tempo.
- **Kunci PIN (PIN Lock):** Kunci aplikasi lokal 6 digit yang disimpan sebagai hash PBKDF2-SHA256 + salt acak (tidak pernah teks asli).
- **Tujuan Tabungan (Savings Goal):** Target nominal Rupiah dengan tenggat tanggal (`targetDate`) dan nominal terkumpul (`currentAmount`) yang dicatat terpisah dari saldo Dompet agar tidak terjadi penghitungan ganda.
- **Scan Struk (Receipt Parser):** Ekstraksi lokal nominal total, tanggal, dan nama toko dari teks/foto struk untuk mengisi cepat formulir transaksi tanpa mengirim data ke server.
- **Paket Berbagi (Shared Ledger Pack):** File JSON berisi satu Dompet beserta transaksi dan kategori terkait untuk dibagikan ke pasangan/keluarga dan digabungkan (*merge*) secara aman berdasarkan `id`.
