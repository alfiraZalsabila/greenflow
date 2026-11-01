# PRD — GREENFLOW Panel & Dashboard

> **Smart Irrigation untuk Tanaman Sawi** · Kelompok 20 TUMBUH
> **Versi:** 0.2 (keputusan Q1, Q2, Q6 sudah dikunci) · **Tanggal:** 1 November 2026
> **Riwayat:** v0.1 draf awal → v0.2 register langsung aktif, Firebase Auth + Firestore via Express, fuzzy 30/45/60% sebagai nilai bawaan simulasi
> **Sumber utama:** SRS GREENFLOW v1.0 (22 September 2025) + keputusan tim pada sesi perencanaan ini
> **Dokumen berikutnya:** `architecture.md` → `schema.md` → `rules.md` → `design.md` (dibuat bertahap setelah PRD ini disetujui)

---

## 1. Ringkasan

GREENFLOW adalah sistem penyiraman otomatis berbasis IoT untuk tanaman sawi. Sensor kelembapan tanah dibaca ESP32, dikirim ke server, lalu server menghitung durasi siram dengan **Fuzzy Sugeno** dan mengembalikan perintah pompa ke ESP32.

PRD ini mencakup **bagian perangkat lunak (web panel + dashboard + backend API)**. Firmware ESP32 dan rangkaian hardware dikerjakan tim IoT; PRD ini hanya mendefinisikan **kontrak integrasi** di antara keduanya (bagian 8).

**Satu kalimat produk:** panel web berbahasa Indonesia, berwarna hijau, tempat admin dan pengguna memantau kelembapan lahan sawi, mengelola data (lahan, perangkat, parameter), dan melihat riwayat penyiraman; admin ditambah kemampuan mengelola akun pengguna.

### 1.1 Masalah yang diselesaikan
| Masalah | Dampak |
|---|---|
| Penyiraman manual tidak sesuai kebutuhan air tanaman | Air boros / sawi stres kelembapan (rentang ideal ±30–60%) |
| Petani tidak punya data kelembapan & riwayat siram | Dinas Pertanian tidak punya bahan evaluasi |
| Pemantauan harus datang ke lahan | Ketergantungan tenaga manual |

### 1.2 Tujuan
1. Pemantauan kelembapan tanah dan status pompa **hampir real-time** dari browser/ponsel.
2. Penyiraman otomatis dengan durasi hasil Fuzzy Sugeno, **tercatat** sebagai riwayat.
3. Pengelolaan data master (lahan, perangkat, parameter) lewat panel admin yang sederhana.
4. Pemisahan peran yang jelas: **admin** (+ kelola akun) dan **pengguna**.

### 1.3 Bukan tujuan (v1)
Sesuai batasan SRS 1.3 & 2.5: pemupukan, hama/penyakit, prakiraan cuaca, jual-beli hasil panen, tanaman selain sawi, aplikasi mobile native, dan lebih dari dua peran.

### 1.4 Indikator keberhasilan
| Indikator | Target |
|---|---|
| Data sensor tampil di dashboard setelah diterima server | ≤ 5 detik (di luar interval kirim ESP32) |
| Telemetri yang valid tersimpan & memicu keputusan | ≥ 99% dalam kondisi koneksi normal |
| Perhitungan durasi fuzzy cocok dengan hitungan manual (bagian 7.4) | 100% pada seluruh kasus uji |
| Pengguna non-teknis menyelesaikan “cek kondisi lahan” tanpa bantuan | ≤ 3 klik dari halaman masuk |
| Akses halaman/endpoint di luar hak akses | 100% ditolak server |

---

## 2. Keputusan Tim & Penyesuaian terhadap SRS

Pembacaan SRS menemukan beberapa hal yang **bertentangan satu sama lain** atau **berasal dari proyek lain**. Tabel ini adalah keputusan yang dipakai PRD. **Mohon dikoreksi bila ada yang tidak sesuai** — ini bagian yang paling perlu direview.

| # | Temuan di SRS | Keputusan di PRD | Alasan |
|---|---|---|---|
| D1 | Bab 4 (FR-01…FR-30), sebagian NFR, `image6` (flowchart SIPERKIM), dan istilah *Developer / Operator / Masyarakat / Perumahan / RTH / PostGIS* berasal dari **proyek portal perumahan (SIPERKIM/DISPERKIMTAN)**, bukan GREENFLOW | Bab 4 SRS **tidak dipakai**. Kebutuhan fungsional ditulis ulang dari use case GREENFLOW (UC-01…UC-13), Bab 2.2, Bab 3, dan flowchart IoT | Isinya tidak relevan dengan sawi/irigasi. **Disarankan SRS Bab 4 diperbaiki** sebelum dikumpulkan |
| D2 | Metode keputusan ditulis **Fuzzy Sugeno** (Bab 1, 2.2, 2.5) tetapi **Fuzzy Mamdani** di Bab 2.1, 2.4, 3.6, 3.9, 3.10 | Pakai **Fuzzy Sugeno** | Bab 1 & batasan desain (2.5) mewajibkan Sugeno dan menjelaskan alasannya |
| D3 | Basis data SRS: **PostgreSQL ≥ 13** + ORM (SI-10, NFR-04) | Pakai **Firebase**: **Cloud Firestore** (data) + **Firebase Authentication** (identitas). Frontend **tidak pernah** mengakses Firebase langsung; semua lewat Express | Keputusan tim (Q2); NFR-04 “tanpa fitur vendor-proprietary” dikecualikan |
| D4 | Stack SRS: React/Next.js + “Node.js atau Laravel” | **React + Vite + Tailwind CSS** (frontend), **Express.js** (backend) | Keputusan tim |
| D5 | SRS: **tidak ada registrasi** — akun dibuat admin (UC-09) | **Ada Login dan Register.** Register publik **langsung aktif** (tanpa persetujuan admin) dan selalu membuat peran **pengguna**; peran admin hanya bisa diberikan oleh admin lain / seed awal. Admin dapat menonaktifkan akun kapan saja | Keputusan tim (Q1). Pembatasan peran menjaga keamanan |
| D6 | SRS Bab 1.3 & 2.5: hanya admin boleh mengubah perangkat/parameter; use case admin vs pengguna berbeda jauh (UC-05/06 hanya pengguna) | **Kedua peran punya fitur yang sama; satu-satunya perbedaan: Kelola Akun Pengguna hanya untuk admin** | Permintaan tim |
| D7 | SRS: dashboard admin (UI-04) dan dashboard pengguna (UI-02) terpisah | **Satu dashboard** untuk kedua peran | Konsekuensi D6; lebih sederhana |
| D8 | SRS: warna utama hijau `#2E7D32` | **Hijau** sebagai warna primer (token `brand-*` TailAdmin diganti ke skala hijau berpusat di `#2E7D32`) | Selaras dengan SRS 3.1 dan arahan tim |
| D9 | NFR-10: logo “Pemkot Parepare/DISPERKIMTAN” di tiap layar | **Ditunda** — DISPERKIMTAN adalah instansi proyek lain; audiens GREENFLOW adalah *Dinas Pertanian dan Peternakan Kota Parepare* | Lihat pertanyaan terbuka Q4 |
| D10 | UC-13 “Backup data” | Dalam aplikasi: **Ekspor data (CSV/XLSX)**. Backup basis data otomatis = urusan konfigurasi Firebase/operasional, bukan fitur UI | Backup penuh tidak realistis sebagai tombol di web |
| D11 | Flowchart IoT (`image5`) menunjukkan ESP32 memutuskan sendiri; teks SRS menyebut **server** menghitung fuzzy dan ESP32 hanya mengeksekusi | **Server menghitung durasi**; ESP32 tetap menegakkan pengaman lokal (relay mati bila tak ada keputusan, batas durasi maksimum) | Sesuai SRS 2.1, SI-02, dan 3.x. Perlu konfirmasi tim IoT (Q5) |

---

## 3. Aktor & Hak Akses

Hanya dua peran (batasan SRS). Satu basis data bersama.

| Kemampuan | Admin | Pengguna |
|---|:-:|:-:|
| Register / Login / Logout / Ubah profil & kata sandi | ✅ | ✅ |
| Dashboard (kelembapan, status pompa, grafik, penyiraman terakhir) | ✅ | ✅ |
| Riwayat penyiraman + filter tanggal | ✅ | ✅ |
| Notifikasi | ✅ | ✅ |
| Kelola lahan | ✅ | ✅ |
| Kelola perangkat (sensor, ESP32, pompa) + token perangkat | ✅ | ✅ |
| Atur ambang batas & parameter penyiraman | ✅ | ✅ |
| Atur parameter Fuzzy Sugeno | ✅ | ✅ |
| Kalibrasi sensor | ✅ | ✅ |
| Pilih mode (Otomatis / Manual) & siram manual | ✅ | ✅ |
| Laporan & ekspor data | ✅ | ✅ |
| **Kelola akun pengguna** (tambah, ubah, nonaktifkan, hapus, ubah peran, reset kata sandi) | ✅ | ❌ |

**Aturan:** penegakan hak akses dilakukan **di server** (Express), bukan hanya menyembunyikan menu. Akses langsung via URL/API ke fitur admin oleh pengguna harus ditolak (SRS 3.1, pesan E-03).

---

## 4. Persona

| | Admin | Pengguna |
|---|---|---|
| Siapa | Staf Dinas Pertanian / petugas teknis yang ditunjuk | Petani / pengelola lahan sawi |
| Keahlian | Paham web & konsep dasar IoT | Cukup bisa memakai browser atau ponsel |
| Pola pakai | Sering (konfigurasi & pengecekan) | Harian (cek lahan) |
| Kebutuhan utama | Mengelola akun, perangkat, parameter; memastikan sistem sehat | Tahu “tanah kering atau tidak, pompa nyala atau tidak, kapan terakhir disiram” |
| Perangkat | Laptop/desktop (1366×768) | Ponsel (≥ 360 px) |

---

## 5. Kebutuhan Fungsional

Prioritas: **M** = Must (wajib v1) · **S** = Should · **C** = Could. Kolom *UC* = rujukan ke use case di SRS.

### 5.1 Autentikasi & Akun
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-01 | **Register**: nama, email, kata sandi (+ konfirmasi). Akun baru berperan *pengguna* dan langsung aktif. Email unik | — (baru, D5) | M |
| FR-02 | **Login** dengan email + kata sandi; setelah berhasil diarahkan ke dashboard; sesi berakhir otomatis (pesan E-04) | UC-01 | M |
| FR-03 | **Logout** dari header di setiap halaman | UC-01 | M |
| FR-04 | Lupa/reset kata sandi lewat email | — | S |
| FR-05 | Profil: ubah nama, ganti kata sandi (verifikasi kata sandi lama) | — | S |
| FR-06 | **Kelola akun pengguna (admin saja)**: daftar + cari, tambah, ubah (nama, peran), nonaktifkan/aktifkan, hapus (dengan konfirmasi), picu reset kata sandi. Admin tidak boleh menghapus/menurunkan dirinya sendiri bila ia admin terakhir | UC-09 | M |
| FR-07 | Akun nonaktif tidak bisa login dan sesinya dicabut | — | M |

**Kriteria penerimaan (ringkas)**
- Register dengan email yang sudah terdaftar menampilkan pesan error jelas; kata sandi minimal 8 karakter.
- Pengguna yang memanggil endpoint `/users` (admin) mendapat penolakan 403 dan UI menampilkan E-03.
- Menghapus akun selalu meminta konfirmasi (SRS Tabel 3.3).

### 5.2 Dashboard & Pemantauan
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-10 | Kartu **kelembapan tanah** (persen besar + label **Kering / Lembap / Basah** + warna) per lahan | UC-02 | M |
| FR-11 | Kartu **status pompa** (“Menyala” / “Mati”) dan **mode** (Otomatis/Manual) | UC-02 | M |
| FR-12 | Kartu **penyiraman terakhir** (waktu, durasi) dan **status perangkat** (online/offline berdasar heartbeat) | UC-02 | M |
| FR-13 | **Grafik garis** kelembapan tanah (hari ini, dapat diganti 7 hari) dengan **garis ambang batas** | UC-02 | M |
| FR-14 | Pembaruan otomatis tanpa muat ulang halaman; tampilkan “terakhir diperbarui” dan peringatan E-05 bila data basi | UC-02 | M |
| FR-15 | Pemilih lahan / ringkasan semua lahan (ringkasan jumlah perangkat online, lahan kering, aktivitas terbaru) | UC-02 | S |
| FR-16 | Opsional bila sensor terpasang: suhu & kelembapan udara, level tandon, volume air (aliran) | UC-02 | C |

Warna status: hijau = cukup, kuning = mulai kering, merah = kering — **selalu disertai label teks** (SRS 3.1).

### 5.3 Kontrol Penyiraman
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-20 | Pilih **mode** per lahan/perangkat: *Otomatis* (fuzzy) atau *Manual* | UC-05 | M |
| FR-21 | **Siram manual**: tombol nyala/mati pompa dengan batas durasi maksimum; pengguna yang menekan tercatat di riwayat | UC-06 | M |
| FR-22 | Siram manual **diblokir** bila level tandon rendah (jika sensor level ada) atau perangkat offline, dengan pesan yang jelas | UC-06 | S |
| FR-23 | Perintah manual dikirim ke ESP32 pada pengiriman telemetri berikutnya (model *pull*); UI menampilkan status “menunggu perangkat” → “dijalankan” | UC-06 | M |

### 5.4 Riwayat & Laporan
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-30 | **Riwayat penyiraman**: waktu mulai, durasi, pemicu (otomatis/manual + siapa), kelembapan sebelum & sesudah, status; urut terbaru; 10 baris/halaman; **filter rentang tanggal** (+ filter lahan) | UC-03 | M |
| FR-31 | **Laporan ringkas**: total siram, total durasi, rata-rata kelembapan, (estimasi volume air bila sensor aliran ada) per rentang tanggal | UC-12 | S |
| FR-32 | **Ekspor** riwayat/laporan/telemetri ke CSV dan XLSX | UC-12, UC-13 (D10) | S |

### 5.5 Notifikasi
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-40 | Notifikasi **di dalam aplikasi** (ikon lonceng di header, badge belum dibaca, tandai sudah dibaca) untuk: tanah kering, air tandon habis/rendah, perangkat offline, sensor bermasalah | UC-04 | M |
| FR-41 | Notifikasi tidak dikirim berulang untuk kondisi yang sama selama kondisi belum pulih (anti-spam) | UC-04 | M |
| FR-42 | Notifikasi lewat email/WhatsApp | UC-04 | C (di luar v1) |

### 5.6 Data Master & Parameter
| ID | Kebutuhan | UC | Prio |
|---|---|---|:-:|
| FR-50 | **Kelola lahan**: nama, lokasi/alamat, luas (opsional), status; tambah/ubah/hapus | UC-10 | M |
| FR-51 | **Kelola perangkat** (sensor, ESP32, pompa): nama, kode perangkat unik, jenis, lahan terkait, status; tambah/ubah/hapus | UC-10 | M |
| FR-52 | **Token perangkat**: dibuat saat perangkat didaftarkan, **ditampilkan sekali**, dapat diputar ulang (rotate) dan dicabut; disimpan dalam bentuk hash | UC-10 | M |
| FR-53 | Hapus data yang masih dipakai data lain ditolak dengan pesan E-08 (mis. perangkat yang sudah punya riwayat → sarankan *nonaktifkan*) | UC-10 | M |
| FR-54 | **Pengaturan parameter** per lahan: ambang kering, ambang cukup, durasi siram maksimum, interval kirim data (validasi E-07) | UC-07 | M |
| FR-55 | **Parameter Fuzzy Sugeno**: titik fungsi keanggotaan (Kering/Lembap/Basah) dan nilai keluaran durasi (z); tombol *Kembalikan ke bawaan* dan pratinjau hasil untuk suatu nilai kelembapan | UC-08 | M |
| FR-56 | **Kalibrasi sensor**: simpan nilai ADC tanah kering & tanah basah per sensor; nilai dikirim ke ESP32 untuk konversi ke persen; riwayat kalibrasi tercatat | UC-11 | S |

### 5.7 Pendukung
| ID | Kebutuhan | Prio |
|---|---|:-:|
| FR-60 | Halaman **Bantuan** singkat (panduan dashboard; ikon `?` di menu) | S |
| FR-61 | **Log aktivitas** (audit) untuk aksi penting: kelola akun, ubah parameter, siram manual, rotate token | S |
| FR-62 | Mode terang & gelap (bawaan TailAdmin) | C |

---

## 6. Alur Utama

**A. Alur data otomatis**
1. ESP32 membaca kelembapan → `POST` telemetri ke server (token perangkat).
2. Server memvalidasi token & data → menyimpan pembacaan → memperbarui “status terakhir” perangkat.
3. Jika mode Otomatis → server menghitung durasi (bagian 7) → membalas `{ perintah pompa, durasi, konfigurasi }`.
4. ESP32 menyalakan relay selama durasi → `POST` laporan hasil (mulai, selesai, status) → server menyimpan **riwayat penyiraman**.
5. Server mengevaluasi kondisi notifikasi (kering, offline, tandon rendah).
6. Dashboard menampilkan perubahan.

**B. Alur pengguna**
`Register/Login → Dashboard → (lihat lahan / riwayat / notifikasi) → opsional ubah mode atau siram manual`

**C. Alur admin tambahan**
`Login → Kelola Akun → tambah/ubah/nonaktifkan pengguna`

---

## 7. Logika Fuzzy Sugeno

### 7.1 Ketentuan dari SRS
- Masukan: kelembapan tanah (%) dengan tiga himpunan: **Kering, Lembap, Basah**.
- Keluaran konstan: **20 s, 5 s, 0 s** (zero-order Sugeno).
- Rumus: `durasi = Σ(μᵢ × zᵢ) ÷ Σ(μᵢ)`.
- Rentang kelembapan ideal sawi ±30–60%.

### 7.2 Aturan
| Aturan | Jika kelembapan… | Maka durasi (z) |
|---|---|---|
| R1 | Kering | 20 detik |
| R2 | Lembap | 5 detik |
| R3 | Basah | 0 detik |

### 7.3 Fungsi keanggotaan bawaan *(keputusan Q6: dipakai sebagai nilai simulasi)*
Titik 30/45/60% ditetapkan sebagai **nilai bawaan untuk simulasi dan pengembangan**. Setelah data nyata dari lahan tersedia, tim IoT mengoreksinya lewat halaman Parameter (FR-55) tanpa mengubah kode. Nilai bawaan tersimpan sebagai data konfigurasi (bukan konstanta di kode) dan modul fuzzy membacanya dari konfigurasi tersebut.

Diturunkan dari dua ambang parameter (`ambangKering` = 30, `ambangCukup` = 60) dan titik tengah `m = (30+60)/2 = 45`:

| Himpunan | Bentuk | μ = 1 | μ turun/naik |
|---|---|---|---|
| Kering | bahu kiri | x ≤ 30 | turun linear 30 → 45 |
| Lembap | segitiga | x = 45 | naik 30 → 45, turun 45 → 60 |
| Basah | bahu kanan | x ≥ 60 | naik linear 45 → 60 |

Pada rancangan ini Σμ selalu 1 dalam rentang 0–100%. Titik-titik tersebut dapat diubah lewat FR-55.

### 7.4 Contoh perhitungan (dipakai sebagai kasus uji)
| Kelembapan | μ Kering | μ Lembap | μ Basah | Durasi |
|---|---|---|---|---|
| 20 % | 1 | 0 | 0 | 20 s |
| 30 % | 1 | 0 | 0 | 20 s |
| 35 % | 0,667 | 0,333 | 0 | (0,667×20 + 0,333×5) = **15 s** |
| 40 % | 0,333 | 0,667 | 0 | (0,333×20 + 0,667×5) = **10 s** |
| 45 % | 0 | 1 | 0 | **5 s** |
| 50 % | 0 | 0,667 | 0,333 | (0,667×5) = 3,33 → **3 s** |
| 60 % | 0 | 0 | 1 | **0 s** (tidak menyiram) |
| 75 % | 0 | 0 | 1 | **0 s** |

### 7.5 Aturan tambahan di sekitar fuzzy
- Hasil dibulatkan ke detik terdekat, lalu dibatasi `durasi siram maksimum`. Hasil 0 = tidak ada perintah siram.
- Bila telemetri berisi sensor **hujan** terdeteksi → tunda penyiraman. Bila sensor **level tandon** menyatakan rendah → blokir + notifikasi “air tandon rendah” (mengikuti flowchart IoT di lampiran SRS). Aturan ini hanya aktif jika sensor tersebut ada.
- Mode Manual: fuzzy **tidak** dijalankan; server hanya meneruskan perintah manual.
- Modul fuzzy harus berupa fungsi murni (tanpa efek samping) agar mudah diuji unit.

---

## 8. Kontrak Integrasi IoT (ESP32 ↔ Server)

Ringkasan tingkat produk; detail endpoint, skema JSON, dan penanganan error ditulis di `architecture.md` dan `schema.md`.

| ID SRS | Arah | Isi |
|---|---|---|
| SI-01 | ESP32 → Server | `POST` HTTPS + JSON: kode perangkat, token, kelembapan (%), status pompa, waktu baca; opsional: suhu/kelembapan udara, hujan, level tandon, aliran |
| SI-02 | Server → ESP32 | Respons JSON: perintah pompa (ON/OFF), durasi (detik), mode; **konfigurasi** (interval kirim, nilai kalibrasi kering/basah) |
| SI-03 | ESP32 → Server | `POST` laporan hasil siram: mulai, selesai, status |

Ketentuan:
- Autentikasi perangkat memakai **token per perangkat** (bukan akun pengguna).
- ESP32 memakai Wi-Fi 2,4 GHz; saat koneksi putus relay tetap mati sampai ada keputusan (SRS 3.2).
- Konversi ADC → persen dilakukan **ESP32** memakai nilai kalibrasi; server menerima persen. *(Q5: konfirmasi tim IoT.)*
- Selama tahap simulasi, data telemetri dapat dihasilkan oleh **simulator** (skrip yang meniru ESP32 dengan token perangkat) agar dashboard dan fuzzy bisa diuji sebelum perangkat nyata siap. Hal ini dirinci di `architecture.md`.
- Interval kirim bawaan **5 menit** (rentang 1–10 menit), dapat diatur per lahan.
- Perangkat dianggap **offline** bila tidak ada telemetri selama > 2× interval.

---

## 9. Antarmuka & Desain

### 9.1 Dasar template
Memakai **TailAdmin Free React** (MIT, v2.5.0, React 19 + Vite 8 + Tailwind v4 + React Router 8 + Base UI). Template ini **SPA murni tanpa backend/auth/store** — semua itu ditambahkan oleh proyek ini.

### 9.2 Peta halaman (menyesuaikan template)
| Rute | Halaman | Akses | Dasar di template |
|---|---|---|---|
| `/signin` | Masuk | Publik | `SignInPage` (ubah + hubungkan auth) |
| `/signup` | Daftar | Publik | `SignUpPage` (ubah + hubungkan auth) |
| `/reset-password` | Lupa kata sandi | Publik | (S) halaman auth tambahan |
| `/` | Dashboard | Semua | Ganti `EcommercePage`, pakai kartu & grafik ApexCharts |
| `/lahan` | Lahan | Semua | `BasicTablesPage` + dialog form |
| `/perangkat` | Perangkat | Semua | `BasicTablesPage` + dialog form |
| `/penyiraman` | Kontrol penyiraman (mode & manual) | Semua | komponen baru (kartu + tombol) |
| `/riwayat` | Riwayat penyiraman | Semua | tabel + filter tanggal (flatpickr) |
| `/parameter` | Parameter & Fuzzy | Semua | `FormElementsPage` |
| `/kalibrasi` | Kalibrasi sensor | Semua | form + tabel riwayat kalibrasi |
| `/laporan` | Laporan & ekspor | Semua | grafik + tombol ekspor |
| `/notifikasi` | Semua notifikasi | Semua | + dropdown lonceng di header (sudah ada di template) |
| `/profil` | Profil | Semua | `ProfilePage` |
| `/bantuan` | Bantuan | Semua | halaman statis |
| `/pengguna` | Kelola akun | **Admin** | `BasicTablesPage` + dialog form |
| `/error-404`, `/error-403` | Error | — | `Error404Page` + 403 baru |

**Dihapus dari template** karena tidak relevan: Calendar, halaman demo UI (alerts/avatars/badge/buttons/images/videos — komponennya tetap dipakai), contoh chart demo, dan semua data/dummy e-commerce. Komponen `src/components/ui/*` dipertahankan.

### 9.3 Arah visual
- **Primer hijau.** Ganti skala token `--color-brand-50…950` di `src/index.css` (saat ini biru) menjadi skala hijau dengan `brand-600 ≈ #2E7D32` (warna utama SRS 3.1). Semua komponen otomatis mengikuti.
- Kontras teks ≥ 4,5:1; font sans-serif jelas (Roboto/Arial/Outfit bawaan template boleh), isi ≥ 14 px (16 px di ponsel), judul 20–24 px.
- Sidebar kiri di desktop, menu hamburger di ponsel; lebar minimum 360 px.
- Tombol mengikuti SRS Tabel 3.3 (Masuk/Tambah/Simpan hijau, Ubah biru, Hapus merah, Batal abu-abu); dialog konfirmasi sebelum hapus.
- Pintasan: `Tab/Shift+Tab`, `Enter` kirim formulir, `Esc` tutup dialog.
- Detail komponen dan token dirinci di `design.md`.

### 9.4 Bahasa
Seluruh teks UI **Bahasa Indonesia baku** (NFR-09). Istilah “Fuzzy Sugeno” hanya muncul di halaman parameter; halaman lain cukup menampilkan hasil (durasi, status pompa). Template memiliki i18n (en/ar/es/de) — tambahkan locale `id`, jadikan bawaan, dan hapus locale lain atau biarkan tidak aktif.

### 9.5 Pesan sistem
Memakai kode pesan SRS Tabel 3.5 (E-01 … E-08) apa adanya; pesan sukses hijau, galat merah.

---

## 10. Stack Teknologi

| Lapisan | Pilihan |
|---|---|
| Frontend | React + Vite + Tailwind CSS + TypeScript, berbasis TailAdmin Free React |
| Backend | Express.js (TypeScript) — **satu-satunya pintu** ke basis data; menerapkan RBAC, validasi, dan modul fuzzy |
| Basis data | **Firebase**: Cloud Firestore (data) + Firebase Authentication (identitas) lewat Admin SDK di Express; peran disimpan sebagai *custom claims* + dokumen pengguna. Aturan keamanan Firestore menolak akses langsung dari klien — **keputusan Q2** |
| Firmware | ESP32 (Arduino C/C++) — dikerjakan tim IoT |
| Komunikasi | HTTPS + REST + JSON |

### 10.1 Versi dependensi (dicek ke npm registry, 1 November 2026)
Semua dependensi dipasang di **versi stabil terbaru**; versi persisnya dikunci lewat `package-lock.json`.

| Paket | Terbaru | Template saat ini | Catatan |
|---|---|---|---|
| `react`, `react-dom` | 19.3.1 | ^19.2.8 | naikkan |
| `vite` | 8.3.5 | ^8.3.0 | `engines.node`: ^20.19 atau ≥22.12 |
| `@vitejs/plugin-react` | 6.1.2 | ^6.1.1 | |
| `tailwindcss`, `@tailwindcss/vite` | 4.3.3 | ^4.3.3 | sudah terbaru |
| `react-router` | 8.5.1 | ^8.4.0 | impor dari `react-router`, bukan `react-router-dom` |
| `apexcharts` / `react-apexcharts` | 8.7.0 / 2.2.0 | ^7.8.0 / ^2.1.1 | `react-apexcharts` mensyaratkan apexcharts ≥ 5.10.1 — naik mayor perlu uji grafik |
| `zod` | 4.6.7 | ^3.25.76 | naik mayor; cek kompatibilitas `@hookform/resolvers` |
| `typescript` | 7.0.2 | ~6.0.2 | **jangan langsung naik** — cek dulu `typescript-eslint` & `oxlint-tsgolint`; bila lolos build + lint, naikkan |
| `express` | 5.3.0 | — | |
| `firebase` (klien) | 13.1.0 | — | hanya untuk sisi klien Firebase Auth bila dipakai (mis. login/reset sandi); tidak dipakai untuk Firestore. Cara pasti login dibahas di `architecture.md` |
| `firebase-admin` | 14.5.0 | — | `engines.node` **≥ 22** |
| `helmet`, `cors`, `express-rate-limit` | 8.3.0 / 2.8.6 / 8.7.2 | — | keamanan Express |
| **Node.js** | — | — | **22 LTS atau lebih baru** (disyaratkan `firebase-admin`; saat ini lingkungan memakai 22.23) |

Aturan setelah setiap pembaruan: jalankan `npm run build` dan `npm run lint` (kebiasaan yang diwajibkan template).

---

## 11. Kebutuhan Non-Fungsional

Disaring dari SRS Bab 5; butir yang merujuk portal perumahan dibuang atau disesuaikan.

| ID | Aspek | Kebutuhan |
|---|---|---|
| NFR-01 | Ketersediaan | Target ≥ 99,5% per bulan; pemulihan data via backup Firebase terjadwal (RPO ≤ 24 jam) |
| NFR-02 | Keandalan | Kegagalan tercatat di log; ESP32 mencoba ulang berkala; relay **fail-safe mati** bila tidak ada keputusan |
| NFR-03 | Kinerja | CRUD panel ≤ 2,5 s (persentil 95); muat dashboard ≤ 3 s di 4G; respons endpoint telemetri ≤ 1 s (persentil 95) |
| NFR-04 | Ergonomi | Responsif 360 px–desktop; WCAG 2.1 AA; kontras ≥ 4,5:1; dashboard dicapai ≤ 3 klik |
| NFR-05 | Keamanan | HTTPS/TLS ≥ 1.2; RBAC di server; kata sandi dikelola Firebase Auth (tidak disimpan sendiri); token perangkat disimpan sebagai hash; rate limiting pada login & endpoint perangkat; validasi semua input (zod); proteksi XSS/CSRF/injection (OWASP ASVS L2 sebagai acuan); rahasia hanya di variabel lingkungan |
| NFR-06 | Privasi | Pengelolaan data akun mengikuti **UU No. 27 Tahun 2022 (PDP)**: kumpulkan data seperlunya (nama, email), hak hapus akun, akses data dibatasi peran |
| NFR-07 | Portabilitas | Dapat dijalankan di Linux x86_64 / Docker; backend tanpa state lokal |
| NFR-08 | Kompatibilitas | Chrome, Firefox, Edge versi terkini |
| NFR-09 | Bahasa | Seluruh antarmuka Bahasa Indonesia |
| NFR-10 | Retensi data | Telemetri mentah disimpan terbatas (usulan 90 hari) lalu dihapus/diringkas, agar kuota & biaya Firebase terkendali |
| NFR-11 | Keselamatan | Tidak terkait keselamatan manusia (SRS NFR-07), namun pompa tidak boleh menyala tanpa batas: durasi maksimum ditegakkan **server dan ESP32** |

---

## 12. Asumsi, Ketergantungan, dan Risiko

**Asumsi**
- A1. Satu akun pengguna dapat melihat **semua lahan** (belum ada penugasan lahan per pengguna). Bila perlu, ditambah di versi berikut.
- A2. Satu lahan memiliki ≥ 1 perangkat ESP32; satu ESP32 mengontrol satu pompa (1–2 kanal relay).
- A3. Zona waktu tampilan **WITA (Asia/Makassar)**; waktu disimpan UTC.
- A4. “IoT dan SC” dipahami sebagai: tim IoT mengerjakan firmware/hardware, tim SC mengerjakan web + backend; titik temu = kontrak pada bagian 8.

**Risiko**
| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kuota/biaya Firestore (tulis telemetri berkala + baca dashboard) | Layanan terhenti/berbayar | Interval 5 menit, retensi (NFR-10), dokumen “status terakhir” terpisah dari riwayat, pertimbangkan paket Blaze dengan anggaran |
| Upgrade mayor (TypeScript 7, ApexCharts 8, Zod 4) memecah template | Build/lint gagal | Naik bertahap, `build` + `lint` tiap langkah |
| SRS belum konsisten (D1, D2) | Salah paham tim | Perbaiki SRS paralel dengan pengembangan |
| Wi-Fi lahan tidak stabil | Data tertunda | Indikator offline + E-05, ESP32 retry, relay fail-safe |
| Kalibrasi sensor kapasitif bervariasi antarperangkat | Persen tidak akurat | Fitur kalibrasi (FR-56) |
| Token perangkat bocor | Data palsu | Hash, rotate/cabut, rate limit |

---

## 13. Urutan Pengerjaan (usulan, tanpa tanggal)

| Fase | Isi | Hasil |
|---|---|---|
| 0 | Setup monorepo (`frontend/`, `backend/`), upgrade dependensi, tema hijau, hapus halaman demo | Aplikasi kosong berwarna hijau, build & lint lulus |
| 1 | Firebase + auth, Register/Login, RBAC, Kelola Akun | FR-01…07 |
| 2 | Lahan, Perangkat, token perangkat, Parameter | FR-50…54 |
| 3 | Endpoint telemetri, modul Fuzzy Sugeno (+ uji unit), dashboard, status perangkat, simulator ESP32 | FR-10…14, bagian 7–8 |
| 4 | Mode & siram manual, riwayat, notifikasi | FR-20…23, 30, 40–41 |
| 5 | Laporan/ekspor, kalibrasi, bantuan, audit log, pengerasan keamanan, UAT dengan tim IoT | FR-31–32, 55–56, 60–61 |

---

## 14. Pertanyaan Terbuka & Keputusan

Q1, Q2, dan Q6 sudah dijawab. Sisanya memakai usulan bawaan dan dapat dilanjutkan ke `architecture.md`; koreksi kapan saja bila perlu.

| # | Pertanyaan | Usulan bawaan |
|---|---|---|
| Q1 | ✅ **Selesai** — Register publik langsung aktif, peran *pengguna*; admin dapat menonaktifkan | — |
| Q2 | ✅ **Selesai** — Firebase Auth + Firestore; frontend selalu lewat Express | — |
| Q3 | ✅ **Diputuskan di `architecture.md` (AD-05)** — polling 10 detik dari cache server; SSE sebagai peningkatan nanti. Pertanyaan baru Q10–Q13 (audit log, hosting, paket Firebase, masa sesi) ada di `architecture.md` bagian 18 | — |
| Q4 | **Logo/branding** apa yang dipakai (Dinas Pertanian dan Peternakan Kota Parepare / GREENFLOW / kampus)? | Logo GREENFLOW sementara |
| Q5 | **Siapa yang menegakkan pengaman** (hujan, level tandon, durasi maksimum): server, ESP32, atau keduanya? Dan konversi ADC→persen di sisi mana? | Keduanya untuk pengaman; konversi di ESP32 |
| Q6 | ✅ **Selesai (sementara)** — Pakai 30/45/60% dan keluaran 20/5/0 detik sebagai nilai simulasi; tim IoT mengoreksi dengan data nyata lewat FR-55 | — |
| Q7 | **Siapa boleh siram manual**: kedua peran (sesuai D6)? | Ya, dua-duanya, tercatat di audit |
| Q8 | **Penugasan lahan per pengguna** dibutuhkan di v1? | Tidak (A1) |
| Q9 | Apakah sensor **opsional** (DHT22, hujan, level, aliran) akan benar-benar dipasang? | Didukung di data/UI sebagai opsional |

---

## 15. Jejak ke SRS

| Use case SRS | Fitur PRD |
|---|---|
| UC-01 Login | FR-02, FR-03 (+ FR-01 Register, D5) |
| UC-02 Lihat dashboard | FR-10…16 |
| UC-03 Lihat riwayat | FR-30 |
| UC-04 Terima notifikasi | FR-40…42 |
| UC-05 Pilih mode | FR-20 |
| UC-06 Siram manual | FR-21…23 |
| UC-07 Atur ambang batas | FR-54 |
| UC-08 Atur parameter fuzzy | FR-55 |
| UC-09 Kelola akun pengguna | FR-06, FR-07 (**admin saja**) |
| UC-10 Kelola lahan, perangkat | FR-50…53 |
| UC-11 Kalibrasi sensor | FR-56 |
| UC-12 Lihat laporan | FR-31, FR-32 |
| UC-13 Backup data | FR-32 (ekspor), D10 |
| SI-01…SI-03 | Bagian 8 |
| SI-04…SI-09 | FR-01…07, 10…14, 30, 50…55 |
| UI-01…UI-07 | Bagian 9.2 (digabung karena D6/D7) |
| Tabel 3.5 (E-01…E-08) | Bagian 9.5 |
