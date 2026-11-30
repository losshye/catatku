PRD: Aplikasi Pencatat Keuangan Pribadi
Versi 1.1 · Status: Draft · Diperbarui 30 November 2026
1. Ringkasan
Aplikasi pencatat keuangan pribadi (nama sementara: Catatku) membantu pengguna di Indonesia mencatat pemasukan dan pengeluaran dengan cepat, melihat ke mana uangnya pergi, dan menjaga pengeluaran tetap sesuai anggaran. Fokus MVP ada pada tiga hal: pencatatan transaksi kurang dari 10 detik, anggaran bulanan yang sederhana, dan ringkasan bulanan yang mudah dipahami. MVP dibangun sebagai web app mobile-first yang bisa dipasang di layar utama (PWA), berjalan offline, dan menyimpan data di perangkat tanpa perlu akun.
Perubahan dari Versi 1.0
Versi 1.1 mengunci platform, cakupan MVP, dan cara pengerjaan agar PRD siap dipakai di Claude Code.
Area
Versi 1.0
Versi 1.1
Platform
Android lebih dulu
Web app mobile-first (PWA) untuk Android dan iOS
Akun
Belum diputuskan
Tanpa akun di MVP, data tersimpan di perangkat
Isi MVP
F1 sampai F6, laporan dasar, dan PIN
F1 sampai F6 dan ringkasan bulanan di beranda
Mata uang
Belum diputuskan
Rupiah saja
Model bisnis
Belum diputuskan
Gratis dan tanpa iklan selama MVP
Tambahan
Tidak ada
Kriteria penerimaan, arah desain, rencana pengerjaan, dan prompt untuk Claude Code (bagian 15 sampai 18)
2. Latar Belakang dan Masalah
Banyak orang merasa uangnya cepat habis tanpa tahu penyebabnya. Pencatatan manual di buku atau spreadsheet sering ditinggalkan karena merepotkan, sementara aplikasi yang sudah ada kerap terlalu rumit, penuh iklan, atau kurang cocok dengan kebiasaan lokal seperti dompet digital, QRIS, dan transfer antarbank.
Masalah utama yang ingin diselesaikan:
• Pengguna lupa mencatat sehingga data tidak lengkap.
• Proses input terlalu panjang sehingga kebiasaan mencatat tidak bertahan.
• Tidak ada gambaran jelas tentang sisa uang yang boleh dipakai bulan ini.
• Sulit membedakan pengeluaran kebutuhan dan keinginan.
3. Tujuan dan Metrik Keberhasilan
Tujuan
Metrik
Target (3 bulan setelah rilis)
Pencatatan cepat
Median waktu input satu transaksi
10 detik atau kurang
Kebiasaan terbentuk
Retensi hari ke-30
25% atau lebih
Kontrol anggaran
Pengguna yang membuat minimal satu anggaran
50% atau lebih
Kepuasan
Rating di toko aplikasi
4,5 atau lebih
Bukan tujuan (MVP): memproses pembayaran atau transfer uang, menyediakan produk investasi atau pinjaman, dan akuntansi untuk bisnis.
4. Target Pengguna
Rina, 24, karyawan baru. Baru menerima gaji pertama dan bingung kenapa gajinya cepat habis. Butuh pencatatan yang ringan dan gambaran sederhana per kategori.
Dedi, 32, kepala keluarga. Mengatur anggaran bulanan rumah tangga, termasuk cicilan dan tagihan rutin. Butuh anggaran per kategori dan pengingat tagihan.
Maya, 21, mahasiswa. Uang saku terbatas dan sering patungan dengan teman. Butuh pencatatan cepat dan peringatan sebelum uang habis.
5. Ruang Lingkup
Masuk MVP: pencatatan transaksi, kategori, beberapa dompet, anggaran bulanan, riwayat dan pencarian, ringkasan bulanan di beranda, serta mode offline penuh. Isinya setara dengan F1 sampai F6 di bagian 7.
Setelah MVP: laporan grafik, kunci aplikasi dengan PIN, transaksi berulang, ekspor data, akun dan sinkronisasi multi perangkat, tujuan tabungan, scan struk, dan berbagi catatan dengan keluarga.
Tidak dikerjakan: koneksi langsung ke rekening bank atau e-wallet, serta fitur transaksi keuangan.
6. User Stories
• Sebagai pengguna, saya ingin mencatat pengeluaran dalam beberapa langkah agar saya tidak malas mencatat.
• Sebagai pengguna, saya ingin memisahkan saldo tunai, rekening bank, dan e-wallet agar saldo tiap akun akurat.
• Sebagai pengguna, saya ingin menetapkan anggaran per kategori agar saya tahu batas belanja bulan ini.
• Sebagai pengguna, saya ingin menerima peringatan saat anggaran hampir habis agar saya bisa menahan diri.
• Sebagai pengguna, saya ingin melihat grafik pengeluaran per kategori agar saya tahu pos terbesar.
• Sebagai pengguna, saya ingin data saya aman dan tidak bisa dibuka orang lain agar saya nyaman mencatat hal pribadi.
7. Kebutuhan Fungsional
ID
Fitur
Deskripsi
Prioritas
F1
Pencatatan transaksi
Pemasukan, pengeluaran, dan transfer antar dompet dengan nominal, kategori, dompet, tanggal, dan catatan
P0
F2
Input cepat
Keypad nominal besar, kategori favorit di bagian atas, dompet dan tanggal terisi otomatis
P0
F3
Kategori
Kategori bawaan (Makan, Transportasi, Belanja, Tagihan, Hiburan, Kesehatan, Pendidikan, Gaji, Lainnya) dan kategori buatan sendiri. Gaji bertipe pemasukan, tujuh kategori lain bertipe pengeluaran, Lainnya berlaku untuk keduanya, dan transfer tidak memakai kategori
P0
F4
Dompet
Tunai, rekening bank, dan e-wallet dengan saldo awal dan saldo berjalan
P0
F5
Anggaran bulanan
Batas per kategori pengeluaran untuk satu bulan tertentu, bilah progres, peringatan visual pada 80% dan 100%, dan tombol Salin dari bulan lalu
P0
F6
Riwayat dan pencarian
Daftar transaksi dengan filter tanggal, kategori, dan dompet; edit dan hapus
P0
F7
Laporan
Ringkasan bulanan, grafik per kategori, dan tren 6 bulan
P1
F8
Transaksi berulang
Gaji, cicilan, dan langganan dengan pengingat
P1
F9
Ekspor data
Unduh dalam format CSV atau PDF
P1
F10
Cadangan dan sinkronisasi
Akun pengguna, backup cloud, dan multi perangkat
P1
F11
Keamanan
Kunci aplikasi dengan PIN; biometrik lewat WebAuthn menyusul
P1
F12
Tujuan tabungan
Target nominal dan tenggat dengan progres
P2
F13
Scan struk
Mengisi nominal dan tanggal otomatis dari foto struk
P2
F14
Catatan bersama
Berbagi dompet atau anggaran dengan pasangan atau keluarga
P2
Prioritas: P0 wajib ada di MVP, P1 menyusul segera setelah MVP, P2 dipertimbangkan kemudian.
8. Alur Pengguna Utama
Pembukaan pertama: tidak ada layar onboarding. Aplikasi langsung menampilkan Beranda dengan satu dompet bawaan, Tunai, bersaldo Rp 0. Saldo awal dan dompet lain (rekening bank, e-wallet) diatur lewat bottom sheet dompet.
Mencatat pengeluaran: buka aplikasi, masukkan nominal di keypad, pilih kategori, ketuk Simpan. Dompet dan tanggal memakai nilai terakhir atau hari ini, dan bisa diubah bila perlu.
Memantau anggaran: beranda menampilkan sisa anggaran bulan ini, pengeluaran hari ini, dan lima transaksi terbaru. Ketuk kategori untuk melihat rinciannya.
9. Kebutuhan Non-Fungsional
• Performa: aplikasi terbuka kurang dari 2 detik dan menyimpan transaksi hampir seketika.
• Offline-first: semua fitur inti berjalan tanpa internet; sinkronisasi baru ada setelah akun tersedia di Fase 2.
• Keamanan: data tetap di perangkat selama pengguna belum membuat akun, komunikasi memakai HTTPS, dan PIN disimpan sebagai hash, bukan teks asli.
• Privasi: patuh pada UU Pelindungan Data Pribadi (UU PDP), pengguna bisa mengekspor dan menghapus datanya, dan tidak menjual data ke pihak ketiga.
• Aksesibilitas: teks bisa diperbesar, kontras warna memadai, dan mendukung pembaca layar.
• Platform: web app mobile-first yang bisa dipasang di layar utama (PWA), berjalan di Android dan iOS dari satu basis kode; aplikasi Play Store lewat Capacitor menyusul bila dibutuhkan.
• Bahasa dan format: Bahasa Indonesia sebagai bawaan, mata uang Rupiah dengan pemisah ribuan titik.
10. Model Data (Ringkas)
Entitas
Atribut utama
Pengguna
id, nama, email, pengaturan, tanggal dibuat
Dompet
id, nama, jenis (tunai, bank, e-wallet), saldo awal, mata uang
Kategori
id, nama, ikon, jenis (pemasukan, pengeluaran, atau keduanya), bawaan atau buatan sendiri
Transaksi
id, jenis, nominal, kategori (kosong untuk transfer), dompet, dompet tujuan (hanya transfer), tanggal, catatan, id transaksi berulang
Anggaran
id, kategori, bulan, batas nominal
Transaksi berulang
id, templat transaksi, frekuensi, tanggal berikutnya
11. Stack Teknis
Stack ini dipilih agar cocok dengan skill desain yang dipakai (animasi dan komponen web) dan agar MVP tetap kecil.
Lapisan
Pilihan
Alasan
Aplikasi
Vite, React, TypeScript
Cepat dikembangkan dan cocok dengan skill desain berbasis web
Gaya
Tailwind CSS
Konsisten dan mudah diubah
Data lokal
Dexie (IndexedDB)
Data tetap di perangkat dan mendukung offline
PWA
vite-plugin-pwa
Bisa dipasang di layar utama dan berjalan offline
Tes
Vitest, Testing Library, satu alur Playwright
Menjaga logika saldo dan anggaran tetap benar
Fase 2
Supabase, Recharts, Capacitor
Akun dan sinkronisasi, grafik laporan, dan aplikasi Play Store
Nominal disimpan sebagai bilangan bulat rupiah, bukan desimal, untuk menghindari kesalahan pembulatan.
12. Rencana Rilis
Fase
Perkiraan
Isi
Fase 1: MVP
6 sampai 8 minggu
F1 sampai F6, uji coba tertutup dengan 20 sampai 30 pengguna
Fase 2: Penyempurnaan
4 sampai 6 minggu
F7 sampai F11, akun dan sinkronisasi, rilis publik sebagai web app, lalu Play Store lewat Capacitor bila dibutuhkan
Fase 3: Pengembangan
Menyusul
F12 sampai F14 dan fitur berbayar bila diperlukan
13. Risiko dan Asumsi
Risiko
• Pengguna berhenti mencatat setelah beberapa minggu. Mitigasi: input sangat cepat, pengingat harian yang bisa diatur, dan ringkasan mingguan.
• Data keuangan bersifat sensitif. Mitigasi: kunci aplikasi dengan PIN, data tetap di perangkat selama MVP, dan kebijakan privasi yang jelas.
• Persaingan dengan aplikasi yang sudah mapan. Mitigasi: fokus pada kecepatan, kesederhanaan, dan kecocokan dengan kebiasaan lokal.
• Data lokal di browser bisa hilang, terutama di Safari iOS bila aplikasi tidak dipasang ke layar utama. Mitigasi: ajak pengguna memasang aplikasi, minta penyimpanan permanen lewat navigator.storage.persist(), dan kerjakan ekspor data (F9) paling awal di Fase 2 bersama sinkronisasi akun.
• Agen coding membangun fitur di luar P0. Mitigasi: aktifkan ponytail, jadikan kriteria penerimaan di bagian 15 sebagai batas, dan review tiap fitur sebelum lanjut.
Asumsi
• Pengguna bersedia mencatat manual selama prosesnya sangat cepat.
• Sebagian besar pengguna awal memakai Android, dan pengguna iOS bersedia memasang aplikasi ke layar utama.
• Integrasi otomatis dengan bank dan e-wallet tidak diperlukan untuk memvalidasi ide.
14. Keputusan dan Pertanyaan Terbuka
Sudah diputuskan di versi 1.1
• Platform: PWA mobile-first.
• Akun: tidak ada di MVP.
• Mata uang: Rupiah saja.
• Model bisnis: gratis tanpa iklan selama MVP.
• Nama sementara: Catatku.
Masih terbuka
• Model bisnis setelah MVP: freemium atau langganan?
• Seberapa penting berbagi dengan pasangan dan keluarga di rilis awal?
• Di mana aplikasi di-host (Vercel, Netlify, atau lainnya) dan apakah memakai domain sendiri?
• Siapa yang menguji di uji coba tertutup dan bagaimana masukannya dikumpulkan?
15. Kriteria Penerimaan MVP
MVP dianggap selesai bila setiap baris di bawah ini lolos, diuji di ponsel dalam keadaan offline.
Fitur
Dianggap selesai bila
F1 dan F2: transaksi dan input cepat
Pengeluaran tercatat dalam 3 langkah dan 10 detik: nominal, kategori, simpan. Mengetik beberapa digit nominal dihitung satu langkah. Dompet dan tanggal terisi otomatis.
F3: kategori
9 kategori bawaan tersedia. Pengguna bisa menambah, mengganti nama, dan menyembunyikan kategori. Kategori yang sudah dipakai tidak bisa dihapus, hanya disembunyikan. Transfer tidak memakai kategori.
F4: dompet
Saldo awal bisa diubah dari bottom sheet dompet. Saldo dompet = saldo awal + pemasukan - pengeluaran, dan selalu cocok dengan riwayat. Transfer menambah satu dompet, mengurangi dompet lain, dan tidak dihitung sebagai pemasukan atau pengeluaran.
F5: anggaran
Anggaran per kategori pengeluaran per bulan, bilah progres, dan peringatan visual di 80% dan 100% (badge pada bilah dan umpan balik saat menyimpan transaksi, tanpa notifikasi push). Bulan baru tanpa anggaran menampilkan tombol Salin dari bulan lalu, tanpa penyalinan otomatis. Anggaran tidak memblokir transaksi.
F6: riwayat
Daftar dikelompokkan per hari dan bisa difilter menurut tanggal, kategori, dan dompet. Hapus meminta konfirmasi atau menyediakan tombol batalkan.
Offline
Semua fitur di atas berjalan tanpa internet, dan data bertahan setelah browser ditutup.
Performa
Skor performa Lighthouse mobile 90 atau lebih, dan muat pertama kurang dari 2 detik di jaringan 4G.
16. Arah Desain
Antarmuka dibuat tenang dan berfokus pada angka, dengan gerak hanya untuk memberi umpan balik. Panduan ini dipakai bersama taste skill dan emil-design-eng.
• Tampilan: bersih, satu warna aksen, nominal sebagai pusat perhatian. Hindari tampilan template generik seperti gradien ungu dan bayangan kartu berlebihan.
• Angka: format Rp 1.250.000 dengan angka tabular agar sejajar. Pemasukan dan pengeluaran dibedakan dengan tanda + dan -, tidak hanya warna.
• Gerak: durasi di bawah 300 ms dengan easing ease-out. Keypad dan tombol Simpan dipakai berkali-kali sehari, jadi hanya diberi efek tekan ringan. Hormati prefers-reduced-motion.
• Sentuhan: area ketuk minimal 44 px, dan tombol utama berada di jangkauan ibu jari.
• Tema: terang dan gelap mengikuti pengaturan perangkat, memakai variabel warna sejak awal.
• Layar MVP: beranda, input transaksi, anggaran, dan riwayat. Tidak ada layar lain: dompet dan kategori dikelola lewat bottom sheet dari keempat layar itu.
17. Rencana Pengerjaan dengan Claude Code
Pekerjaan dibagi empat tahap, dan skill diaktifkan bertahap supaya instruksinya tidak saling bertabrakan.
1.  Fondasi (superpowers): brainstorming singkat untuk hal yang belum jelas, lalu rencana implementasi tertulis dan struktur proyek.
2.  Fitur inti F1 sampai F6 (superpowers dan ponytail): tes dulu untuk logika saldo dan anggaran, lalu implementasi paling sederhana yang lolos kriteria di bagian 15.
3.  Tampilan (taste skill dan emil-design-eng): poles beranda, input cepat, anggaran, dan riwayat sesuai bagian 16.
4.  Review (ecc): review kode dan review keamanan sebelum uji coba tertutup.
Caveman bersifat opsional untuk sesi panjang. Matikan saat meminta penjelasan atau review yang perlu detail. Pasang skill hanya dari repositori resmi penulisnya.
18. Prompt Pembuka untuk Claude Code
Simpan PRD ini sebagai docs/PRD.md (ekspor Markdown dari dokumen ini), jalankan claude di folder proyek, lalu tempel prompt berikut sebagai pesan pertama.
Kamu membantu saya membangun aplikasi pencatat keuangan pribadi bernama Catatku.

KONTEKS
- Baca docs/PRD.md sampai habis sebelum mengerjakan apa pun. PRD itu satu-satunya sumber kebenaran untuk fitur dan batasan.
- Target saat ini hanya MVP: PWA mobile-first, offline-first, tanpa akun, data tersimpan di perangkat. Kerjakan hanya fitur P0 (F1 sampai F6).
- Stack: Vite, React, TypeScript, Tailwind CSS, Dexie, vite-plugin-pwa, Vitest, Testing Library, dan satu alur Playwright. Jangan menambah library lain tanpa alasan satu kalimat yang saya setujui.

CARA KERJA
1. Pakai skill superpowers. Ajukan paling banyak 3 pertanyaan untuk hal yang belum jelas di PRD, lalu tulis rencana implementasi bertahap ke docs/PLAN.md. Berhenti dan tunggu persetujuan saya sebelum menulis kode.
2. Kerjakan berurutan: F4 dompet, F3 kategori, F1 dan F2 transaksi dan input cepat, F5 anggaran, F6 riwayat.
3. Untuk setiap fitur, tulis tes lebih dulu untuk logikanya (saldo, sisa anggaran, transfer, pembulatan), lalu implementasi.
4. Pakai ponytail: solusi paling sederhana yang memenuhi kriteria penerimaan di PRD bagian 15. Jangan menambah abstraksi, fitur, atau pengaturan di luar PRD. Kalau ragu, tanya saya.
5. Kerjakan tampilan setelah logika fitur selesai, dengan taste skill dan emil-design-eng sesuai PRD bagian 16.
6. Setiap fitur selesai: jalankan tes, lint, dan typecheck sampai lolos, lalu commit kecil dengan pesan yang jelas.

ATURAN DATA
- Nominal disimpan sebagai bilangan bulat rupiah, tidak pernah float.
- Transfer antar dompet bukan pemasukan atau pengeluaran.
- Semua data tetap di perangkat. Jangan kirim data ke server mana pun.

BATASAN
- Jangan mengerjakan fitur P1 atau P2.
- Jangan mengubah PRD. Kalau ada yang bertentangan atau kurang, tanya saya.
- Di akhir tiap sesi, tulis ringkasan: apa yang selesai, apa yang dilewati, dan risiko yang kamu lihat.

Mulai dengan langkah 1.
