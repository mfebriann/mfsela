# MFSÉLA

Situs katalog parfum MFSÉLA dengan React, TypeScript, dan Vite. Foto, tipografi, dan data produk berasal dari paket referensi.

## Menjalankan

Gunakan Node.js 20.19+ atau 22.12+.

```sh
npm ci
npm run dev
```

Buka URL lokal yang ditampilkan Vite.

## Membangun dan memeriksa

```sh
npm run build
npm run preview -- --host localhost --port 3000
```

Hasil build berada di `dist/`. Pada hosting statis, arahkan permintaan halaman seperti `/produk/senja` dan `/checkout` ke `index.html` agar tautan langsung berfungsi.

Di terminal lain, jalankan pemeriksaan Chromium.

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/check.mjs
```

`CHROMIUM_PATH` dapat menunjuk ke instalasi Chromium atau Chrome lain. Skrip memakai `http://localhost:3000` dan menulis tangkapan layar ke `../captures` secara bawaan. Atur `MFSELA_URL` atau `MFSELA_CAPTURES` bila diperlukan. Gunakan `--interactions-only` atau `--captures-only` untuk menjalankan satu bagian.

## Data dan perilaku

- Sumber katalog berada di `data/Produk.json`. Rating dan jumlah ulasan dihitung dari distribusi bintang di berkas tersebut. Stok ukuran Sora 10 ml mengikuti acuan 22 karena status stok tidak tersedia di JSON.
- Data Wishlist dan keranjang tersimpan di peramban. Tiga favorit dan dua barang pada tangkapan layar berasal dari data uji. Halaman akun, kontak, dan checkout beroperasi di peramban. Data formulir tidak dikirim ke layanan eksternal.
- Checkout berlanjut ke halaman QRIS simulasi. Kode QR contoh berisi teks demo. Tombol Cek status pembayaran langsung menyelesaikan simulasi, mengurangi barang pesanan dari keranjang, dan menampilkan status Lunas (simulasi).
- Katalog memakai URL kategori seperti `/koleksi?aroma=kayu`. Detail Sora dengan ukuran 10 ml dapat dibuka melalui `/produk/sora?ukuran=10ml`.
- Laporan dan tangkapan layar ada di folder `pengujian/` dalam arsip penyerahan.

## Admin MFSÉLA

Jalankan `npm ci` dan `npm run dev -- --host 127.0.0.1` dengan Node.js 22.13 atau lebih baru. Buka `/admin` melalui alamat loopback yang dicetak Vite. Pada akses pertama, gunakan email Anda dan buat kata sandi 12–128 karakter.

Aplikasi menyimpan data lokal di `.mfsela/`. Untuk menjalankan pengujian dengan data terpisah, arahkan `MFSELA_DATA_DIR` ke direktori lain. Pemulihan kata sandi lokal memakai nilai `MFSELA_LOCAL_RECOVERY_KEY` yang Anda tetapkan saat menjalankan server.

Di hosting Sites, isi secret runtime `MFSELA_ADMIN_BOOTSTRAP_EMAIL` dengan email akun ChatGPT pemilik Site sebelum penyiapan akun admin pertama. Panel admin memakai akun pemilik yang terdaftar dan kata sandi admin. Pemulihan kata sandi memeriksa identitas pemilik melalui sesi ChatGPT. Katalog, pesanan, dan pengaturan tersimpan di D1. Foto tersimpan di R2. `npm run build:worker` menghasilkan Worker di `dist/server/index.js`. Deploy memerlukan binding `DB` dan `BUCKET` serta migrasi di `drizzle/`.

Pembelian menggunakan QRIS simulasi. Saat konfirmasi, pesanan tercatat dan stok berkurang. Ringkasan penjualan di admin mencerminkan pesanan simulasi tersebut.

Untuk preview privat yang dibuka langsung di admin, jalankan `VITE_MFSELA_ADMIN_PREVIEW=true npm run build:worker`. Alamat utama masuk ke `/admin`, dan beranda toko tersedia di `/toko`.

Untuk storefront publik, pilih akses publik di Sites dan jalankan `npm run build:worker`. Beranda toko tersedia di `/` dan `/toko`, sedangkan panel admin tetap di `/admin`.
