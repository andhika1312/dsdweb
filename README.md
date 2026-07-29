# Deadly Sins Disciples — Website Badside

Website resmi + sistem berangkas/keuangan internal untuk **Deadly Sins Disciples**.

Isinya 2 bagian:
1. **Halaman utama** (publik) — culture/sejarah, struktur keluarga (Original Satans → Hood President → Young Satans → Locals), tombol masuk anggota.
2. **Dashboard anggota** (privat, login) — berangkas (stok otomatis terjumlah), keuangan kota, laporan aktivitas, manajemen anggota (khusus OG), pengaturan webhook Discord.

Dibangun tanpa build-tool (HTML/CSS/JS murni) + Firebase (Auth + Firestore), supaya bisa langsung di-deploy ke Netlify sebagai static site.

---

## 1. Setup Firebase (wajib, ini "otak" dari sistemnya)

1. Buka [console.firebase.google.com](https://console.firebase.google.com) → **Add project** → kasih nama bebas (misal `deadly-sins-disciples`).
2. Di dashboard project, klik ikon **Web `</>`** → daftarkan app (nama app bebas) → **jangan** centang Firebase Hosting (kita pakai Netlify).
3. Copy object `firebaseConfig` yang muncul.
4. Buka file **`js/firebase-config.js`**, ganti bagian `GANTI_...` dengan config asli kamu.
5. Di menu kiri Firebase Console:
   - **Authentication** → tab *Sign-in method* → aktifkan **Email/Password**.
   - **Firestore Database** → **Create database** → pilih *production mode* → pilih lokasi server (`asia-southeast2 (Jakarta)` paling deket).
6. Masuk ke **Firestore → Rules**, hapus isi default, tempel isi file **`firestore.rules`** dari project ini, lalu klik **Publish**.

## 2. Bikin akun OG pertama (akun admin awal)

Karena akun anggota baru cuma bisa dibuat lewat Dashboard oleh OG, akun **OG pertama** harus dibuat manual sekali saja:

1. Firebase Console → **Authentication → Users → Add user**. Isi email & password akun OG pertama kamu. Catat **User UID**-nya (muncul di list setelah dibuat).
2. Firebase Console → **Firestore Database → Start collection** → nama collection: `users` → Document ID: **paste UID tadi**. Isi field:
   - `name` (string) → nama kamu
   - `role` (string) → `og`
   - `email` (string) → email tadi
3. Selesai. Sekarang login ke website pakai email/password itu → otomatis masuk sebagai OG dan bisa buka menu **Anggota** & **Pengaturan** untuk nambahin sisanya.

> Semua akun anggota **setelahnya** tinggal dibuat lewat Dashboard → menu **Anggota** → form "Tambah Anggota Baru". Otomatis sekalian bikin akun login-nya.

## 3. Setup Discord Webhook (notifikasi otomatis)

1. Di server Discord kamu → Server Settings → Integrations → Webhooks → **New Webhook** → pilih channel laporan → copy **Webhook URL**.
2. Login ke Dashboard sebagai OG → menu **Pengaturan** → tempel URL webhook → **Simpan Webhook** → coba **Kirim Tes**.
3. Setelah itu, setiap update berangkas, keuangan, atau anggota otomatis terkirim ke channel Discord itu.

## 4. Deploy ke Netlify

**Cara termudah (drag & drop):**
1. Buka [app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag seluruh folder project ini (yang sudah diisi `firebase-config.js`) ke halaman itu.
3. Netlify otomatis kasih link `namaacak.netlify.app`. Bisa diganti nama di **Site settings → Change site name**, atau pasang domain sendiri di **Domain settings**.

**Cara via Git (disarankan biar gampang update):**
1. Push folder ini ke repo GitHub/GitLab.
2. Di Netlify → **Add new site → Import an existing project** → hubungkan repo.
3. Build command: kosongkan. Publish directory: `.` (root).
4. Deploy.

## 5. Ganti data & foto anggota

- Foto anggota diisi lewat **URL gambar** (upload dulu ke Discord/Imgur/dsb, lalu copy link-nya) di form Dashboard → Anggota. Kalau kosong, otomatis tampil inisial nama.
- Teks sejarah/culture di halaman utama ada di file **`index.html`** bagian `<section id="culture">` — edit langsung teksnya sesuai cerita asli DSD.
- Warna, font, dan seluruh identitas visual ada di **`css/style.css`**.

## 6. Struktur folder

```
dsd-site/
├── index.html          ← halaman utama publik
├── login.html           ← form login anggota
├── dashboard.html        ← dashboard privat
├── firestore.rules       ← aturan keamanan (tempel ke Firebase Console)
├── netlify.toml          ← config deploy Netlify
├── css/style.css
├── js/
│   ├── firebase-config.js  ← WAJIB diisi config Firebase kamu
│   ├── main.js              ← render struktur di halaman utama
│   ├── auth.js               ← logic login
│   └── dashboard.js           ← semua logic dashboard
└── assets/logo.png
```

## 7. Cara kerja fitur "berangkas otomatis terjumlah"

Setiap item di berangkas disimpan sebagai 1 dokumen Firestore (misal `weed`, `pistol`, dst). Saat anggota mana pun input "Weed +50", sistem pakai **Firestore transaction** yang baca jumlah sekarang lalu menambahkannya — jadi kalau dua anggota update bersamaan, tetap akurat, tidak saling menimpa. Tampilan tabel juga *realtime* (`onSnapshot`), jadi begitu satu anggota update, anggota lain yang lagi buka dashboard langsung lihat angka terbaru tanpa refresh.

## 8. Role & hak akses

| Role | Lihat & update berangkas/keuangan | Lihat laporan | Atur struktur & akun anggota | Atur webhook |
|---|---|---|---|---|
| **OG** | ✅ | ✅ | ✅ | ✅ |
| **Under OG** | ✅ | ✅ | ❌ | ❌ |
| **Local** | ✅ | ✅ | ❌ | ❌ |

Aturan ini ditegakkan dobel: di tampilan (menu terkunci) **dan** di `firestore.rules` (jadi walau di-hack lewat browser console, tetap ketolak server Firebase).

---

Kalau ada bagian yang mau ditambah (misal kategori item berangkas, grafik keuangan, atau approval sebelum transaksi tercatat), tinggal bilang — struktur di atas sudah dirancang gampang buat dikembangin lagi.
