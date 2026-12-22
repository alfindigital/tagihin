# Tagihin

Pembuat faktur untuk freelancer dan usaha jasa kecil di Indonesia. Buat faktur rapi, simpan sebagai PDF, kirim lewat WhatsApp, dan lihat siapa yang belum bayar. Semua jalan di browser, tanpa akun.

**Coba langsung:** https://tagihin-e0d.pages.dev

## Yang bisa dilakukan

- Data usaha: nama, alamat, telepon, rekening pembayaran, dan logo (opsional).
- Daftar klien: nama, nomor WhatsApp, alamat. Klien baru otomatis masuk saat kamu menyimpan tagihan.
- Buat faktur: nomor otomatis naik dengan awalan yang bisa kamu ubah, tanggal, jatuh tempo, baris rincian (deskripsi, jumlah, harga), diskon (Rp atau persen), pajak (persen), dan catatan. Format Rupiah: Rp 1.250.000.
- Daftar tagihan dengan status belum dibayar, lunas, dan lewat jatuh tempo (dihitung dari tanggal di perangkatmu). Tandai lunas dengan tanggal bayar.
- Halaman Jatuh tempo: tagihan yang belum dibayar, urut dari yang paling dekat jatuh tempo. Ini pengingatmu. Tagihin tidak mengirim apa pun sendiri.
- Per faktur: cetak atau simpan PDF (tata letak A4 bersih), buka WhatsApp dengan pesan siap kirim (`wa.me`), salin pesan, duplikat.
- Ekspor semua faktur ke CSV, cadangkan dan pulihkan semua data lewat JSON.
- Bisa dipasang sebagai aplikasi (PWA) dan dibuka tanpa internet setelah dimuat sekali.

## Privasi

- Data tersimpan di `localStorage` browser perangkatmu. Tidak ada server, database cloud, akun, iklan, atau pelacak.
- Aplikasi tidak melakukan permintaan jaringan selain memuat berkasnya sendiri. Tidak ada font atau skrip dari luar.
- WhatsApp hanya dibuka dengan pesan yang sudah terisi. Kamu yang menekan kirim.
- **Kalau data browser dihapus, atau kamu ganti perangkat atau browser, datamu hilang.** Unduh cadangan JSON dari menu Usaha & data secara berkala dan simpan di tempat aman.

## Jalankan di komputer sendiri

Butuh Node.js 22 atau lebih baru. Aplikasinya (`js/`) tanpa dependensi. Halamannya dirakit dengan Astro jadi HTML biasa di `dist/`.

```
git clone https://github.com/alfindigital/tagihin.git
cd tagihin
npm ci
npm start        # rakit, lalu buka http://localhost:8080
npm run build    # rakit ke dist/ dan periksa hasilnya
npm test         # rakit, lalu semua tes
```

Service worker hanya aktif lewat `http://localhost` atau HTTPS.

## Tes

Tes unit ada di `tests/lib.test.js` dan mencakup hitungan uang bilangan bulat (tanpa float), penomoran faktur, status dan jatuh tempo, escape CSV, penyusunan pesan dan tautan WhatsApp, serta cadangan JSON. Logika murni ada di `js/lib.js`; antarmuka di `js/app.js`.

## Batasan yang perlu kamu tahu

- Data terikat satu browser di satu perangkat. Tidak ada sinkron antar perangkat; pindah lewat cadangan JSON.
- WhatsApp tidak bisa menerima lampiran dari tautan. Simpan PDF dulu, lalu lampirkan sendiri di chat.
- Di dialog cetak browser, matikan opsi "Header dan footer" supaya PDF bersih.
- Hanya Rupiah dan satu tarif pajak per faktur. Ini bukan e-Faktur dan tidak mengurus bea meterai atau pelaporan pajak.
- CSV memakai koma dan UTF-8. Di Excel versi Indonesia, buka lewat Data, Dari Teks/CSV.
- Penyimpanan browser terbatas (sekitar 5 MB). Logo diperkecil otomatis agar hemat tempat.
- Diuji di Chrome. Safari, Firefox, dan berbagai HP belum diuji menyeluruh.

## Mengubah isi

- Judul, penjelasan, dan tanya jawab halaman depan serta panduan ada di `src/data/halaman.mjs`. Angka contohnya dihitung `js/lib.js` saat dirakit.
- Kalau berkas aplikasi atau daftar halaman berubah, naikkan `VERSI` di `sw.js`.
- `tools/check-dist.mjs` menggagalkan `npm run build` kalau ada tautan putus, halaman tanpa isi, atau daftar offline yang basi.
- Yang dipasang ke Cloudflare Pages adalah `dist/`, bukan folder utama.

## Lisensi

MIT. Lihat berkas `LICENSE`. Data contoh di aplikasi fiktif; nomor telepon memakai pola 0812-0000-0000.
