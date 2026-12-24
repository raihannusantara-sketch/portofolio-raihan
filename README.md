# Portofolio Statis + Admin CMS (GitHub Pages)

Website portofolio statis dengan dua halaman terpisah:
- **Halaman Publik (`index.html`)**: Tampilan bersih untuk pengunjung (`https://raihannusantara-sketch.github.io/portofolio-raihan/`).
- **Dashboard Admin (`admin.html`)**: Panel CMS untuk menambah/mengedit pengalaman, proyek, sertifikat, pendidikan, keahlian, profil, dan kontak **tanpa perlu edit kode** (`https://raihannusantara-sketch.github.io/portofolio-raihan/admin.html`).

## Struktur Folder

```text
.
├── index.html           # Dashboard publik
├── admin.html           # Dashboard admin (CMS + Auto-Publish GitHub)
├── css/
│   ├── style.css        # Gaya tema publik (Dark/Light mode)
│   └── admin.css        # Gaya khusus Dashboard Admin
├── js/
│   ├── data.js          # Data profil, kontak, pengalaman, proyek, sertifikat
│   ├── shared.js        # Utilitas bersama & kompresi gambar
│   ├── script.js        # Interaksi halaman publik
│   └── admin.js         # Logika Admin CMS & GitHub Auto-Publish
├── assets/
│   ├── img/
│   │   └── foto.jpg
│   ├── cv/
│   │   └── cv.html
│   ├── sertifikat/      # File gambar/PDF sertifikat
│   └── proyek/          # Folder screenshot proyek
└── README.md
```

## Cara Pakai Dashboard Admin (`admin.html`) Tanpa Ngoding

1. Buka `admin.html` (misalnya `https://raihannusantara-sketch.github.io/portofolio-raihan/admin.html` atau `http://localhost:5173/admin.html`).
2. Masuk menggunakan **GitHub Personal Access Token** (Fine-grained token dengan akses **Contents: Read and write** khusus ke repository `portofolio-raihan`).
   - Token hanya disimpan di browser perangkat Anda (`localStorage` / `sessionStorage`) dan diverifikasi langsung oleh server GitHub.
   - Untuk penggunaan lokal/offline tanpa token, pilih **Mode Offline / Lokal**.
3. Tambah, edit, hapus, atau ubah urutan **Proyek**, **Pengalaman**, **Sertifikat**, **Pendidikan**, **Keahlian**, dan **Profil & Kontak**. Upload gambar akan otomatis dikompres.
4. Klik **Publish ke GitHub**: semua perubahan `js/data.js` beserta file gambar/PDF baru langsung di-commit ke branch `main` dan otomatis di-deploy oleh GitHub Actions ke halaman publik.

## Aturan Penamaan & Path

- Gunakan **huruf kecil semua**, **tanpa spasi**, dan pakai **tanda hubung (`-`)** untuk semua nama file dan folder (contoh: `sertifikat-web-dasar.png`, `proyek-kasir-toko/`).
- Gunakan **path relatif** (contoh: `assets/img/foto.jpg`, bukan `/assets/img/foto.jpg`) agar berjalan normal di GitHub Pages dan saat dibuka langsung di browser.

## Cara Menambah Proyek / Sertifikat Secara Manual

1. Proyek: buat folder `assets/proyek/<nama-proyek>/`, isi `info.txt` (`Judul`, `Deskripsi`, `Peran saya`, `Fitur utama`, `Teknologi`, `Link demo`, `Link GitHub`) serta screenshot (`01.png`, `02.png`), lalu daftarkan di array `proyek` pada `js/data.js`.
2. Sertifikat: taruh file gambar/PDF ke `assets/sertifikat/` lalu daftarkan di array `sertifikat` pada `js/data.js`.
