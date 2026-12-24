# Portofolio Statis

Website portofolio statis menggunakan HTML, CSS, dan JavaScript murni dengan path relatif sehingga dapat dibuka langsung (`index.html`) maupun di-deploy ke GitHub Pages.

## Struktur Folder

```text
.
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── data.js          # Data pengalaman, proyek, sertifikat
│   └── script.js        # Interaksi: menu, filter, modal
├── assets/
│   ├── img/
│   │   ├── foto.jpg     # Foto profil portofolio
│   │   ├── foto-cv-kemeja-hitam.jpg # Foto khusus CV
│   │   └── portfolio-qr.svg # QR code ke portofolio online
│   ├── cv/
│   │   ├── cv.html      # CV yang bisa dicetak/disimpan sebagai PDF
│   │   └── cv.pdf       # PDF terbaru dari CV HTML
│   ├── sertifikat/      # File gambar/PDF sertifikat (masukkan sendiri)
│   └── proyek/
│       ├── proyek-1/
│       │   ├── info.txt
│       │   ├── 01.png
│       │   └── 02.png
│       └── proyek-2/
└── README.md
```

## Hosting di GitHub Pages

Setelah GitHub Pages diaktifkan, workflow `.github/workflows/deploy-pages.yml` menerbitkan website otomatis setiap ada push ke branch `main` (atau bisa dijalankan manual dari tab **Actions**). Untuk pertama kali, buka **Settings → Pages → Build and deployment**, pilih **GitHub Actions** sebagai source. Pastikan repo publik jika menggunakan GitHub Free.

Setelah workflow berhasil, website tersedia di `https://raihannusantara-sketch.github.io/portofolio-raihan/`. Konten website dan file yang ada di repo dapat diakses publik.

## Aturan Penamaan & Path

- Gunakan **huruf kecil semua**, **tanpa spasi**, dan pakai **tanda hubung (`-`)** untuk semua nama file dan folder (contoh: `sertifikat-web-dasar.png`, `proyek-kasir-toko/`).
- Gunakan **path relatif** (contoh: `assets/img/foto.jpg`, bukan `/assets/img/foto.jpg`) agar berjalan normal di GitHub Pages dan saat dibuka langsung di browser.

## Mengelola Konten Lewat CMS Studio

Website ini memiliki **CMS Studio lokal** tanpa perlu backend atau login server. CMS hanya aktif saat website dibuka lewat `file://` atau `localhost`; pada hosting publik, kontrol CMS disembunyikan dan data selalu dibaca dari `js/data.js`.

1. Buka website secara lokal melalui `file://` atau `localhost`, lalu klik **`+ Kelola CMS`** (atau buka URL `#cms`). Kontrol CMS tidak tersedia di hosting publik.
2. Tambah, edit, atau hapus **Proyek**, **Sertifikat**, **Pengalaman**, **Pendidikan**, **Keahlian**, maupun **Profil & Kontak**. Upload gambar di CMS akan dikompres otomatis.
3. Saat dikelola secara lokal, perubahan langsung tampil dan tersimpan di browser (`localStorage`).
4. Untuk mempublikasikan perubahan ke **GitHub Pages** agar terlihat oleh semua pengunjung:
   - Buka tab **Publish / Backup** di CMS Studio.
   - Klik **Simpan ke `js/data.js`** (atau **Download `data.js`**) lalu timpa file `js/data.js` di folder proyek sebelum commit & push.

## Cara Menambah Proyek Baru (Manual via File)

1. Buat folder baru di dalam `assets/proyek/` dengan nama huruf kecil dan tanda hubung, misalnya `assets/proyek/proyek-3/`.
2. Salin atau buat file `info.txt` di dalam folder proyek tersebut dengan format berikut:
   ```text
   Judul:
   Deskripsi:
   Peran saya:
   Fitur utama:
   - 
   - 
   Teknologi:
   Link demo:
   Link GitHub:
   ```
3. Masukkan screenshot proyek ke folder yang sama dengan penamaan berurutan (`01.png`, `02.png`, dst.). Kompres gambar terlebih dahulu agar halaman tetap ringan.
4. Tambahkan entri proyek baru ke array `proyek` di `js/data.js` menggunakan path relatif menuju screenshot di `assets/proyek/<nama-folder>/`.

## Cara Menambah Sertifikat Baru

1. Masukkan file sertifikat (gambar seperti `.jpg`/`.png`/`.webp` atau `.pdf`) ke folder `assets/sertifikat/`.
2. Pastikan nama file menggunakan huruf kecil dan tanda hubung (contoh: `dicoding-belajar-dasar-web.jpg` atau `bnsp-web-developer.pdf`). Kompres file gambar agar ukurannya ringan.
3. Tambahkan entri sertifikat ke array `sertifikat` di `js/data.js` (berisi judul/nama sertifikat, penerbit, tahun, kategori, dan path relatif file di `assets/sertifikat/...`).

