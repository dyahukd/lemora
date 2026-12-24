# Lemora

**Your Wardrobe, Your Aura.** Lemari digital untuk mendata baju, memadukan outfit, dan merencanakan mau pakai apa besok.

**Coba langsung:** https://dyahukd.github.io/lemora/

![Dashboard Lemora](assets/screenshots/dashboard.jpg)

Dibuat oleh Dilbina Windi Azahra dan Dyah Utami Kesuma Dewi.

## Fitur

- **Dashboard**: outfit hari ini, rencana 7 hari ke depan, dan ringkasan isi lemari.
- **My Closet**: data pakaian dengan foto, brand, warna, dan acara yang cocok. Latar foto yang polos bisa dihapus otomatis.
- **Outfit Studio**: padukan baju di atas kain gingham, minta outfit kejutan, lalu simpan hasilnya sebagai gambar.
- **Outfit Planner**: kalender outfit, satu jadwal untuk satu hari.
- **Style Suggestions**: sampai 3 rekomendasi outfit sesuai acara dan palet warna.
- **Wardrobe Insights**: grafik kategori dan warna, plus daftar baju yang belum pernah masuk outfit.
- **Settings**: tema terang dan gelap, serta backup data.

| Outfit Studio | Style Suggestions |
| :---: | :---: |
| ![Outfit Studio](assets/screenshots/studio.jpg) | ![Style Suggestions](assets/screenshots/suggestions.jpg) |

| Outfit Planner (tema gelap) |
| :---: |
| ![Outfit Planner](assets/screenshots/planner-dark.jpg) |

## Cara kerja rekomendasi

Rekomendasi memakai aturan, bukan AI. Lemora menyusun kombinasi yang sah (Top dan Bottom, atau satu Dress), lalu memberi nilai:

| Kondisi | Nilai |
| :--- | :--- |
| Tag acara cocok | +12 per pakaian |
| Warna masuk palet pilihan | +6 per pakaian |
| Pakaian favorit | +1 per pakaian |
| Dua warna serasi | +1 atau +2 per pasangan |
| Outfit lebih lengkap | +0,25 per pakaian |

Pencocokan warna membaca nama warna dalam bahasa Inggris, misalnya "Sage" atau "Navy".

## Teknologi

HTML, CSS, dan JavaScript tanpa framework. Data dan foto disimpan di browser lewat IndexedDB, jadi tidak ada server dan tidak perlu login. Karena itu, isi lemari di satu perangkat tidak muncul di perangkat lain. Untuk memindahkannya, pakai **Settings > Download backup**.

## Menjalankan

Buka `index.html` di browser. Tidak ada yang perlu di-install.

## Mengubah isi

| Mau mengubah | Buka file |
| :--- | :--- |
| Kalimat sambutan, tagline, nama pembuat | `js/config.js` |
| Contoh baju, outfit, dan jadwal | `js/sample-closet.js` |
| Warna tema | Bagian paling atas `css/style.css` |
| Susunan outfit di atas kain | `js/flatlay.js` |

Contoh baju hanya dimuat saat pertama kali dibuka. Setelah mengubahnya, buka **Settings > Load the sample closet** untuk melihat hasilnya.

## Struktur

```text
lemora/
├── index.html
├── css/style.css
├── js/
│   ├── config.js          Teks yang bisa diganti
│   ├── sample-closet.js   Contoh isi lemari
│   ├── colors.js          Nama warna menjadi kode warna
│   ├── garments.js        Gambar pakaian
│   ├── photos.js          Ukuran foto dan hapus latar
│   ├── database.js        Penyimpanan IndexedDB
│   ├── services.js        Aturan outfit, jadwal, rekomendasi, backup
│   ├── flatlay.js         Susunan outfit dan simpan sebagai gambar
│   ├── pages.js           Tampilan tiap halaman
│   └── app.js             Klik, ketikan, dan form
└── assets/                Font, ikon, dan screenshot
```

Font judul cadangan: [Gelasio](https://fonts.google.com/specimen/Gelasio), SIL Open Font License.
