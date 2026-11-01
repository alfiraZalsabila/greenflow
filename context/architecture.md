# Architecture — GREENFLOW Panel & Dashboard

> **Versi:** 0.1 (draft untuk review) · **Tanggal:** 1 November 2026
> **Bergantung pada:** `PRD.md` v0.2 (keputusan D1–D11, Q1, Q2, Q6 sudah dikunci)
> **Dokumen berikutnya:** `schema.md` (struktur data) → `rules.md` (aturan kode & proses) → `design.md` (UI/tema)
> **Cakupan:** bagian perangkat lunak (frontend, backend, Firebase, kontrak ESP32). Firmware dan rangkaian hardware di luar cakupan.

---

## 1. Prinsip Arsitektur

1. **Express adalah satu-satunya pintu ke Firebase.** Browser dan ESP32 hanya berbicara dengan Express; aturan Firestore menolak semua akses langsung dari klien (PRD D3, Q2).
2. **Hak akses ditegakkan di server**, bukan hanya di menu (SRS 3.1, E-03).
3. **Logika keputusan hanya ada di server** (modul Fuzzy Sugeno sebagai fungsi murni yang mudah diuji). ESP32 tetap punya pengaman lokal (PRD D11).
4. **Hemat kuota Firebase sejak awal**: karena semua tulis/baca lewat Express, cache di memori server menjadi alat utama (bagian 12).
5. **Sederhana dulu.** Satu instance server, polling alih-alih SSE, satu repositori. Jalur naik kelas dicatat di bagian 17.
6. **Dapat dikembangkan tanpa perangkat keras**: Firebase Emulator + simulator ESP32 (PRD bagian 8).

---

## 2. Keputusan Arsitektur (ADR ringkas)

| ID | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| AD-01 | **Login dimediasi Express** (opsi *b* dari diskusi): Express memverifikasi kata sandi lewat REST Firebase Auth, lalu menerbitkan **session cookie** (`httpOnly`, `Secure`, `SameSite=Strict`) | Sesuai prinsip “semua lewat Express”; token tidak terjangkau JavaScript sehingga lebih tahan XSS; frontend tidak memuat SDK Firebase | Express melihat kata sandi saat login/register (tidak disimpan); ada kode ekstra dibanding SDK klien; wajib proteksi CSRF (bagian 8.4) |
| AD-02 | **Satu origin**: frontend statis dan API disajikan dari domain yang sama (`/api/v1/*` di-proxy ke Express) | Cookie `SameSite=Strict` bekerja tanpa CORS; permukaan serangan lebih kecil. Saat dev, Vite *proxy* meniru hal yang sama | CORS dimatikan (hanya allowlist untuk dev bila perlu) |
| AD-03 | Nama cookie `__session` | Satu-satunya cookie yang diteruskan Firebase Hosting ke Cloud Run; menjaga opsi hosting tetap terbuka | — |
| AD-04 | **Otorisasi memakai cache pengguna di memori** (diisi *snapshot listener* Firestore pada koleksi `users`), custom claims dipertahankan sebagai cermin | Perubahan peran/penonaktifan berlaku ≤ ~1 detik tanpa baca database per request; claims tetap sinkron sebagai pertahanan berlapis (PRD Q2) | Cache harus di-*warm* saat start; klaim bukan sumber kebenaran tunggal |
| AD-05 | **Dashboard memakai polling** 10 detik dengan `ETag`/304; data dilayani dari **cache memori** yang diperbarui saat telemetri masuk | Jawaban Q3. Polling nyaris tanpa biaya baca Firestore karena cache. Cukup untuk data yang berubah per menit | Jeda tampilan ≤ ~10 detik; SSE jadi peningkatan (bagian 17) |
| AD-06 | **Satu instance Express** untuk v1 | Cache, penjadwal, dan notifikasi anti-duplikat jauh lebih sederhana | Tidak *scale-out* otomatis; jalur naik kelas di bagian 17 |
| AD-07 | **Monorepo npm workspaces**: `frontend`, `backend`, `packages/shared`, `simulator` | Skema zod dan tipe dipakai bersama FE/BE sehingga kontrak API tidak melenceng | Satu `npm install`; versi dependensi dikunci satu `package-lock.json` |
| AD-08 | **TypeScript di seluruh kode**; frontend memakai konfigurasi TailAdmin; backend `tsc` + `tsx` (dev) | Konsisten, tipe dibagi lewat `packages/shared` | Naik ke TypeScript 7 hanya bila toolchain lolos (PRD 10.1) |
| AD-09 | **TanStack Query** untuk pengambilan data frontend (cache, polling `refetchInterval`, status loading/error seragam) | Template tidak punya lapisan data; polling dan invalidasi cache adalah kebutuhan inti | Satu dependensi tambahan |
| AD-10 | **Token perangkat**: format `kodePerangkat.rahasia`, rahasia 32 byte acak; yang disimpan hanya **SHA-256**, dibandingkan dengan `timingSafeEqual` | Token berentropi tinggi, tidak perlu bcrypt; bocor di database ≠ bocor token | Token ditampilkan sekali; rotasi = token lama langsung mati |
| AD-11 | **Telemetri idempoten**: ID dokumen = `{perangkat}_{waktuBaca}`; duplikat dari *retry* ESP32 tidak membuat data ganda | Wi-Fi lahan tidak stabil, ESP32 pasti mengulang kirim | Penulisan memakai `create()` dan menangani “sudah ada” sebagai sukses |
| AD-12 | **Pengembangan memakai Firebase Emulator Suite** (Auth + Firestore), produksi memakai proyek Firebase asli | Tanpa biaya/kuota saat simulasi; tes terisolasi | Perlu `firebase-tools` dan Java (untuk emulator Firestore) |
| AD-13 | **Perangkat pengendali (ESP32) = unit yang berautentikasi**; sensor dan pompa adalah perangkat anak yang menempel ke pengendali. Mode dan perintah manual melekat pada pengendali; parameter melekat pada lahan | Hanya ESP32 yang berbicara ke server; menyederhanakan token dan perintah | Detail di `schema.md` |
| AD-14 | **Waktu disimpan UTC**, ditampilkan **WITA (Asia/Makassar)** di frontend | PRD A3 | Semua `Timestamp` Firestore dalam UTC |

---

## 3. Gambaran Sistem

```mermaid
flowchart LR
  subgraph LAHAN["Lahan sawi"]
    SN["Sensor kelembapan tanah"] --> ES["ESP32"]
    ES --> RL["Relay"] --> PM["Pompa air"]
  end

  subgraph SRV["Server (satu origin)"]
    PX["Reverse proxy HTTPS"]
    FE["Build statis React"]
    API["Express API"]
    FZ["Modul Fuzzy Sugeno"]
    CH[("Cache memori")]
    PX --> FE
    PX --> API
    API --> FZ
    API --> CH
  end

  BR["Browser admin / pengguna"] -->|"HTTPS + cookie sesi"| PX
  ES -->|"HTTPS JSON + token perangkat"| PX
  API -->|"Admin SDK"| FS[("Cloud Firestore")]
  API -->|"Admin SDK + REST"| FA["Firebase Auth"]
```

---

## 4. Komponen dan Tanggung Jawab

| Komponen | Teknologi | Tanggung jawab |
|---|---|---|
| **Frontend** | React 19, Vite, Tailwind v4, React Router 8, TanStack Query, react-hook-form + zod, ApexCharts (dasar TailAdmin) | Antarmuka admin/pengguna, validasi formulir awal, polling, ekspor lewat unduhan dari API |
| **Backend API** | Express 5, TypeScript, zod, pino, helmet | Autentikasi, RBAC, validasi, logika bisnis, modul fuzzy, penerimaan telemetri, notifikasi, laporan/ekspor |
| **Modul Fuzzy** | TypeScript murni di `backend/src/modules/fuzzy` | Menghitung durasi siram dari kelembapan + konfigurasi (PRD bagian 7) |
| **Penjadwal internal** | `node-cron` dalam proses Express | Deteksi perangkat offline (tiap menit), rollup per jam, pembersihan |
| **Cache memori** | Map/LRU dalam proses | Pengguna, lahan, perangkat+status terakhir, seri kelembapan hari ini |
| **Firebase Auth** | Admin SDK + REST (Identity Toolkit) | Identitas, kata sandi, email reset, penonaktifan |
| **Cloud Firestore** | Admin SDK | Penyimpanan data; aturan keamanan = tolak semua dari klien |
| **Simulator** | Skrip Node (`simulator/`) | Meniru ESP32 mengirim telemetri dengan pola kelembapan yang dapat diatur |
| **ESP32** | (tim IoT) | Membaca sensor, kirim telemetri, jalankan relay sesuai respons, pengaman lokal |

---

## 5. Struktur Repositori

```text
greenflow/
├─ package.json                  # npm workspaces
├─ package-lock.json
├─ .nvmrc                        # Node 22+
├─ docs/                         # PRD.md, architecture.md, schema.md, rules.md, design.md
├─ firebase/
│  ├─ firebase.json              # emulator Auth + Firestore
│  ├─ firestore.rules            # allow read, write: if false;
│  └─ firestore.indexes.json
├─ packages/
│  └─ shared/                    # skema zod, tipe, konstanta (kode pesan E-01…E-08, peran)
├─ backend/
│  ├─ src/
│  │  ├─ server.ts               # bootstrap + graceful shutdown
│  │  ├─ app.ts                  # susunan middleware + router
│  │  ├─ config/                 # env (divalidasi zod), firebase init
│  │  ├─ middleware/             # requestId, auth, requireRole, deviceAuth, csrf, rateLimit, error
│  │  ├─ lib/                    # logger, errors (AppError + kode E-xx), cache, etag, csv/xlsx
│  │  ├─ jobs/                   # offline-detector, hourly-rollup, retention
│  │  └─ modules/
│  │     ├─ auth/  users/  lahan/  devices/  telemetry/  watering/
│  │     ├─ parameters/  calibration/  notifications/  reports/  audit/
│  │     └─ fuzzy/               # murni, tanpa I/O
│  │        (tiap modul: routes → controller → service → repository)
│  ├─ test/                      # unit + integrasi (emulator)
│  └─ Dockerfile
├─ frontend/                     # hasil salinan TailAdmin Free React, lalu disesuaikan
│  ├─ src/
│  │  ├─ App.tsx                 # registri rute (satu-satunya sumber rute)
│  │  ├─ api/                    # client fetch + hook TanStack Query per sumber daya
│  │  ├─ contexts/               # theme (bawaan) + auth-context.tsx
│  │  ├─ components/{ui,shared,layout}   # dipertahankan; layout & sidebar disesuaikan
│  │  ├─ pages/main/<fitur>/     # dashboard, lahan, perangkat, penyiraman, riwayat, parameter, …
│  │  ├─ pages/others/auth/      # masuk, daftar, lupa kata sandi
│  │  └─ messages/id.json        # locale Indonesia (bawaan)
│  └─ vite.config.ts            # proxy /api → http://localhost:3000
├─ simulator/                    # esp32-sim.ts
└─ deploy/                       # docker-compose.yml, Caddyfile, .env.example
```

Aturan: kode khusus satu halaman diletakkan di folder halamannya (konvensi template); `packages/shared` hanya berisi hal yang benar-benar dipakai dua sisi.

---

## 6. Arsitektur Frontend

### 6.1 Penyesuaian TailAdmin
- Pertahankan: `AppLayout`, `AuthLayout`, `components/ui/*`, header (notifikasi, tema, menu pengguna), `PageMeta`, `PageBreadcrumb`, tabel, form, ApexCharts.
- Hapus: Calendar, halaman demo UI/chart/e-commerce, data dummy, locale selain `id` (PRD 9.2, 9.4).
- Tema hijau: ganti `--color-brand-50…950` di `src/index.css` (detail di `design.md`).
- Menambah halaman mengikuti konvensi template: folder `pages/main/<fitur>/index.tsx` → daftarkan di `App.tsx` → tambahkan item di `sidebar/data.tsx` + kunci di `messages/id.json`.

### 6.2 Rute dan penjaga
```text
<Route element={<AuthLayout/>}>            publik (jika sudah login → redirect ke /)
  /signin  /signup  /reset-password
<Route element={<RequireAuth><AppLayout/></RequireAuth>}>
  /  /lahan  /perangkat  /penyiraman  /riwayat  /parameter
  /kalibrasi  /laporan  /notifikasi  /profil  /bantuan
  <Route element={<RequireRole role="admin"/>}>
    /pengguna  /audit
```
- `AuthProvider` memanggil `GET /api/v1/auth/me` saat aplikasi dibuka. `401` → arahkan ke `/signin` dengan pesan E-04; `403` → halaman 403 dengan pesan E-03.
- Menu admin disembunyikan untuk pengguna, tetapi **server tetap menolak** (AD-01, prinsip 2).

### 6.3 Lapisan data
- `api/client.ts`: pembungkus `fetch` (`credentials: "same-origin"`, header `X-Requested-With`, penanganan galat seragam berbentuk `{ error: { code, message } }`).
- Satu file hook per sumber daya (`useLahan`, `useDevices`, `useDashboard`, …). Dashboard memakai `refetchInterval: 10_000` dan berhenti saat tab tidak terlihat (`refetchIntervalInBackground: false`).
- Mutasi memakai `useMutation` + `invalidateQueries`; pesan sukses “Data berhasil disimpan.” (SRS Tabel 3.3).
- Formulir: react-hook-form + skema zod dari `packages/shared` (sama persis dengan validasi server, termasuk E-07).

### 6.4 Tampilan data
- Waktu diformat WITA dengan `date-fns` + `Intl` (`Asia/Makassar`).
- Indikator “data basi”: bila `lastSeenAt` lebih lama dari 2× interval → tampil E-05 dan status perangkat *offline*.
- Tabel riwayat: paginasi sisi server (10 baris/halaman) dengan filter tanggal.

---

## 7. Arsitektur Backend

### 7.1 Urutan middleware
`requestId → pino-http → helmet → (parser JSON, batas 100 KB) → rateLimit → [cookie-parser → csrf → auth → requireRole] atau [deviceAuth] → router → notFound → errorHandler`

### 7.2 Lapisan per modul
| Lapisan | Aturan |
|---|---|
| `routes` | Memasang middleware per rute dan skema zod; tanpa logika |
| `controller` | Mengubah request → panggilan service → respons; tanpa akses Firestore |
| `service` | Logika bisnis, memeriksa aturan (mis. E-08), memanggil repository, menulis audit |
| `repository` | Satu-satunya tempat yang menyentuh Firestore/Auth; mudah diganti saat uji |

Express 5 meneruskan galat dari handler `async` ke `errorHandler` secara otomatis.

### 7.3 Format galat
```json
{ "error": { "code": "E-07", "message": "Nilai tidak valid. Pastikan ambang kering lebih kecil dari ambang cukup dan keduanya berada di antara 0 dan 100.", "details": [{ "field": "ambangKering", "issue": "…" }] } }
```
Kode memakai SRS Tabel 3.5 (E-01…E-08) ditambah kode teknis (`AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `RATE_LIMITED`, `INTERNAL`). Status HTTP: 400/401/403/404/409/429/503. Pesan ke pengguna selalu Bahasa Indonesia; detail teknis hanya di log.

### 7.4 Konfigurasi
Semua variabel lingkungan divalidasi zod saat start; proses **gagal cepat** bila ada yang kurang.

| Variabel | Fungsi |
|---|---|
| `NODE_ENV`, `PORT` | Mode dan port |
| `FIREBASE_PROJECT_ID` | Proyek Firebase |
| `GOOGLE_APPLICATION_CREDENTIALS` atau `FIREBASE_SERVICE_ACCOUNT_JSON` | Kredensial Admin SDK (produksi) |
| `FIREBASE_WEB_API_KEY` | Untuk REST login/reset (bukan rahasia kuat, tapi tidak disimpan di frontend) |
| `FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST` | Hanya saat dev/test |
| `SESSION_COOKIE_DAYS` | Masa sesi (bawaan 7) |
| `APP_ORIGIN` | Untuk pemeriksaan `Origin` |
| `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD` | Hanya untuk skrip seed admin pertama |

Berkas `.env` tidak masuk git; `deploy/.env.example` berisi contoh tanpa nilai rahasia.

### 7.5 Penjadwal (satu instance)
| Job | Jadwal | Fungsi |
|---|---|---|
| `offline-detector` | tiap 1 menit | Dari cache: perangkat tanpa telemetri > 2× interval → tandai offline + notifikasi |
| `hourly-rollup` | tiap jam | Ringkas pembacaan jam sebelumnya (min/rata-rata/maks/jumlah) per perangkat |
| `retention` | harian | Pelengkap TTL Firestore bila perlu (NFR-10) |

---

## 8. Autentikasi dan Otorisasi

### 8.1 Alur login (AD-01)
```mermaid
sequenceDiagram
  participant B as Browser
  participant X as Express
  participant A as Firebase Auth

  B->>X: POST /auth/login (email, kata sandi)
  X->>X: rate limit dan validasi zod
  X->>A: REST signInWithPassword
  A-->>X: idToken atau galat
  X->>X: cek status pengguna di cache
  X->>A: createSessionCookie (7 hari)
  A-->>X: session cookie
  X-->>B: 200 + Set-Cookie __session (httpOnly, Secure, SameSite=Strict)
  B->>X: GET /auth/me (cookie)
  X-->>B: id, nama, peran
```
Galat login selalu satu pesan generik (E-02) — tidak membedakan “email tidak ada” dan “sandi salah”.

### 8.2 Register (FR-01)
`POST /auth/register` → validasi (email unik, sandi ≥ 8 karakter) → Admin SDK `createUser` → set custom claim `role: "pengguna"` → tulis dokumen `users/{uid}` (`status: "aktif"`) → langsung login (alur 8.1). Peran **tidak pernah** diterima dari body request.

### 8.3 Peran dan penegakan
- Sumber kebenaran peran/status saat request: **dokumen `users/{uid}` lewat cache listener** (AD-04). Custom claim `role` dijaga sinkron setiap kali admin mengubah peran.
- `requireRole("admin")` hanya dipasang pada `/users*` dan `/audit-logs` (PRD bagian 3).
- Menonaktifkan akun: set `status = "nonaktif"` + Admin SDK `disabled: true` + `revokeRefreshTokens` → cache memperbarui dalam ~1 detik → request berikutnya ditolak (FR-07).
- Admin terakhir tidak boleh dihapus/diturunkan/dinonaktifkan (cek dalam transaksi).

### 8.4 Perlindungan CSRF dan sesi
- Cookie `SameSite=Strict` + `Origin` harus sama dengan `APP_ORIGIN` untuk metode selain GET/HEAD + header `X-Requested-With` wajib. API hanya menerima `application/json`.
- Sesi 7 hari tanpa perpanjangan otomatis; habis → `401` → E-04. Logout menghapus cookie dan mencabut token.
- Rate limit: login 5/menit per (IP+email), register 10/jam per IP, reset sandi 5/jam per IP, API umum 300/menit per pengguna.

### 8.5 Reset dan ganti sandi
- Lupa sandi: REST `sendOobCode` (email standar Firebase); respons selalu sama agar tidak membocorkan email terdaftar.
- Ganti sandi (FR-05): verifikasi sandi lama via REST lalu `updateUser({password})` dan cabut sesi lain.
- Admin “reset sandi” (FR-06): memicu email reset, **bukan** menetapkan sandi pengguna.

### 8.6 Admin pertama
Skrip `npm run seed:admin -w backend` membuat akun admin dari `ADMIN_SEED_EMAIL/PASSWORD`, memberi claim `admin`, dan menulis dokumen `users`. Dijalankan sekali per lingkungan.

---

## 9. Alur Telemetri dan Penyiraman

### 9.1 Otomatis
```mermaid
sequenceDiagram
  participant E as ESP32
  participant X as Express
  participant F as Firestore

  E->>X: POST /device/telemetry (Bearer kode.rahasia)
  X->>X: deviceAuth (hash), rate limit, validasi
  X->>F: create pembacaan (idempoten)
  X->>X: perbarui cache status dan seri hari ini
  X->>F: update status terakhir perangkat
  X->>X: fuzzy (kelembapan, parameter lahan) bila mode otomatis
  X-->>E: perintah pompa, durasi, mode, konfigurasi
  E->>E: relay ON selama durasi lalu OFF
  E->>X: POST /device/watering-report (mulai, selesai, status)
  X->>F: simpan riwayat penyiraman
  X->>X: evaluasi notifikasi dan simpan bila baru
```

### 9.2 Manual (FR-20…23)
1. Pengguna menekan “Siram” → `POST /devices/:id/manual-watering` → server menulis `commands/{id}` berstatus `menunggu` (tolak bila perangkat offline, tandon rendah, atau mode bukan manual; memakai pesan jelas).
2. Pada telemetri berikutnya, respons SI-02 memuat perintah itu (durasi ≤ batas maksimum) dan status menjadi `terkirim`.
3. Laporan hasil siram (SI-03) mengubah status menjadi `selesai` dan mengisi riwayat dengan pemicu **manual + id pengguna**.
4. UI menampilkan “menunggu perangkat → dijalankan” lewat polling. Karena model *pull*, **jeda maksimal = interval kirim** (bawaan 5 menit). Perintah kedaluwarsa (mis. 15 menit) otomatis dibatalkan.

### 9.3 Usulan format data (mengisi bagian “Contoh format data” SRS yang kosong — **perlu konfirmasi tim IoT**)

*Permintaan SI-01* — `POST /api/v1/device/telemetry`, header `Authorization: Bearer <kodePerangkat>.<rahasia>`
```json
{
  "readAt": "2026-11-01T14:30:00Z",
  "seq": 1284,
  "moisturePct": 38.4,
  "adcRaw": 2410,
  "pumpState": "OFF",
  "optional": { "airTempC": 31.2, "airHumidityPct": 68, "rain": false, "tankLow": false, "flowLiters": 0.0 },
  "fw": "1.0.0",
  "rssi": -61
}
```
*Respons SI-02*
```json
{
  "ok": true,
  "serverTime": "2026-11-01T14:30:01Z",
  "mode": "otomatis",
  "command": { "id": "c_8f2", "pump": "ON", "durationSec": 12, "source": "fuzzy" },
  "config": { "intervalSec": 300, "maxDurationSec": 20, "calibration": { "adcDry": 3100, "adcWet": 1350 } }
}
```
*Laporan SI-03* — `POST /api/v1/device/watering-report`
```json
{ "commandId": "c_8f2", "startedAt": "2026-11-01T14:30:03Z", "endedAt": "2026-11-01T14:30:15Z", "status": "selesai", "moistureBeforePct": 38.4, "moistureAfterPct": 41.0 }
```
Aturan: `readAt` memakai waktu NTP ESP32; bila selisih dengan waktu server > 5 menit, server memakai waktunya sendiri dan menandai `clockSkew`. Bila `command` tidak ada → ESP32 membiarkan relay mati.

### 9.4 Deteksi kondisi dan notifikasi (FR-40, FR-41)
- Status tiap perangkat menyimpan penanda aktif: `dry`, `offline`, `tankLow`, `sensorFault`.
- Notifikasi dibuat hanya pada transisi **tidak aktif → aktif**; saat pulih, penanda dihapus tanpa notifikasi baru. Ini mencegah spam.
- `sensorFault`: persen di luar 0–100 atau ADC menempel di ujung rentang.
- Notifikasi disimpan global; status baca per pengguna disimpan terpisah (detail di `schema.md`).

---

## 10. Modul Fuzzy Sugeno

```ts
// backend/src/modules/fuzzy/sugeno.ts — fungsi murni, tanpa I/O
export interface FuzzyConfig {
  ambangKering: number;   // 30
  ambangCukup: number;    // 60
  titikTengah?: number;   // bawaan: (ambangKering + ambangCukup) / 2 = 45
  keluaran: { kering: number; lembap: number; basah: number }; // 20, 5, 0 detik
  maxDurationSec: number;
}
export interface FuzzyResult {
  mu: { kering: number; lembap: number; basah: number };
  label: "Kering" | "Lembap" | "Basah";
  rawSec: number;       // Σ(μ·z) / Σμ
  durationSec: number;  // dibulatkan, dibatasi maxDurationSec
}
export function computeWatering(moisturePct: number, cfg: FuzzyConfig): FuzzyResult;
```
- Menolak masukan di luar 0–100 (dianggap `sensorFault`, tidak menyiram).
- Konfigurasi dibaca dari parameter lahan (nilai bawaan 30/45/60 dan 20/5/0 — PRD Q6), **bukan konstanta di kode**.
- Pembulatan setengah-ke-atas; `durationSec = 0` berarti tidak ada perintah.
- Uji unit wajib memuat seluruh baris tabel PRD 7.4 dan kasus batas (30, 45, 60, <0, >100, `ambangKering ≥ ambangCukup` ditolak validasi).
- Gerbang tambahan (hujan, tandon rendah) berada di `telemetry.service`, bukan di modul fuzzy, agar fuzzy tetap murni.

---

## 11. Rancangan API (`/api/v1`)

Detail skema ada di `packages/shared` dan `schema.md`. **A** = admin saja, **S** = semua peran login, **D** = token perangkat, **P** = publik.

| Kelompok | Endpoint | Akses | FR |
|---|---|:-:|---|
| Auth | `POST /auth/register` · `/auth/login` · `/auth/logout` · `/auth/forgot-password` · `GET /auth/me` | P / S | 01–04 |
| Profil | `PATCH /me` · `POST /me/change-password` | S | 05 |
| Pengguna | `GET/POST /users` · `GET/PATCH/DELETE /users/:id` · `POST /users/:id/disable` · `/enable` · `/reset-password` | **A** | 06, 07 |
| Lahan | `GET/POST /lahan` · `GET/PATCH/DELETE /lahan/:id` | S | 50 |
| Parameter | `GET/PUT /lahan/:id/parameters` · `POST /lahan/:id/parameters/fuzzy/preview` · `/fuzzy/reset` | S | 54, 55 |
| Perangkat | `GET/POST /devices` · `GET/PATCH/DELETE /devices/:id` · `POST /devices/:id/token/rotate` · `/token/revoke` | S | 51–53 |
| Kalibrasi | `GET/POST /devices/:id/calibrations` | S | 56 |
| Dashboard | `GET /dashboard/summary` · `GET /lahan/:id/status` · `GET /lahan/:id/series?range=today\|7d` | S | 10–16 |
| Kontrol | `PUT /devices/:id/mode` · `POST /devices/:id/manual-watering` · `GET /commands/:id` | S | 20–23 |
| Riwayat | `GET /waterings?from&to&lahanId&page` | S | 30 |
| Laporan | `GET /reports/summary` · `GET /exports/{waterings\|readings}.{csv\|xlsx}` | S | 31, 32 |
| Notifikasi | `GET /notifications` · `GET /notifications/unread-count` · `POST /notifications/read` | S | 40, 41 |
| Audit | `GET /audit-logs` | **A** | 61 |
| Perangkat (ESP32) | `POST /device/telemetry` · `POST /device/watering-report` | D | SI-01…03 |
| Operasional | `GET /healthz` | P | — |

Catatan: audit log dibatasi admin karena memuat aksi kelola akun (**butuh konfirmasi — Q10**). Hapus data yang masih dipakai → `409` + E-08.

---

## 12. Strategi Data dan Kuota Firestore

Struktur lengkap ada di `schema.md`. Di sini hanya hal yang memengaruhi arsitektur.

**Koleksi (ringkas):** `users`, `lahan`, `devices`, `readings`, `readingRollups`, `waterings`, `commands`, `notifications`, `notificationReads`, `calibrations`, `auditLogs`.

**Taktik hemat:**
1. **Dokumen status terakhir** per perangkat (kelembapan terbaru, pompa, `lastSeenAt`, penanda alarm) — dashboard membaca ini dari cache, bukan dari `readings`.
2. **Cache memori** diisi *snapshot listener* (users, lahan, devices) dan *write-through* saat telemetri masuk (status + seri hari ini). Polling dashboard = 0 baca Firestore.
3. **Rollup per jam** untuk grafik 7 hari dan laporan, sehingga tidak membaca ribuan pembacaan mentah.
4. **TTL Firestore** pada `readings.expireAt` (usulan 90 hari, NFR-10).
5. **Paginasi kursor** untuk riwayat; ekspor pembacaan mentah dibatasi rentang ≤ 31 hari.
6. **Indeks komposit** dideklarasikan di `firestore.indexes.json` (mis. `waterings(lahanId, startedAt desc)`).

**Kuota paket Spark** (Firebase docs, dicek 1 Nov 2026): 20.000 tulis dan 50.000 baca per hari; melebihi kuota → permintaan gagal (tidak ditagih). Perkiraan beban (2 tulis per telemetri + rollup + riwayat):

| Interval kirim | Tulis/hari per ESP32 | ESP32 maksimum di Spark (± tulis) |
|---|---:|---:|
| 10 menit | ≈ 300 | ≈ 65 |
| **5 menit (bawaan)** | ≈ 600 | **≈ 33** |
| 1 menit | ≈ 2.900 | ≈ 6 |

Angka di atas masih menyisakan ruang untuk riwayat, notifikasi, dan audit hanya jika jumlah perangkat jauh di bawah batas. Untuk simulasi dan pilot kecil, Spark cukup. Untuk produksi disarankan **Blaze dengan anggaran & peringatan biaya**, juga karena backup terjadwal (NFR-01, RPO ≤ 24 jam) dan Cloud Run mensyaratkan Blaze. Bila kuota habis, API membalas `503` dengan pesan E-06 dan mencatat peringatan.

---

## 13. Keamanan

| Area | Kontrol |
|---|---|
| Transport | HTTPS/TLS ≥ 1.2 di reverse proxy; HSTS lewat helmet |
| Sesi | Cookie `httpOnly`, `Secure`, `SameSite=Strict`; sesi 7 hari; cabut saat nonaktif/logout |
| CSRF | `SameSite=Strict` + cek `Origin` + header `X-Requested-With` + hanya JSON |
| Otorisasi | `requireRole` di server; cache pengguna; admin terakhir dilindungi |
| Input | Zod di setiap rute; batas ukuran body 100 KB; parameter query divalidasi |
| Perangkat | Token di-hash, rotasi/cabut, rate limit per token, token tidak pernah masuk log |
| Kata sandi | Dikelola Firebase Auth; tidak disimpan/di-log oleh Express; minimal 8 karakter |
| Firestore | Aturan `allow read, write: if false`; hanya Admin SDK yang bisa menulis |
| Rahasia | Hanya variabel lingkungan; akun layanan hak minimal; tidak ada kunci di repo |
| Logging | pino JSON dengan *redaction* (`authorization`, `cookie`, `password`, `token`); `requestId` di setiap log |
| Header | helmet (CSP ketat untuk SPA statis, `frame-ancestors 'none'`) |
| Privasi (UU PDP) | Data pribadi hanya nama & email; hapus akun menghapus Auth + dokumen + anonimkan jejak audit |
| Dependensi | `npm audit` di CI; Dependabot/renovate mingguan |

---

## 14. Lingkungan dan Deployment

### 14.1 Lingkungan
| Lingkungan | Backend | Firebase | Tujuan |
|---|---|---|---|
| **dev** | `npm run dev` (tsx watch) | **Emulator** Auth + Firestore | Pengembangan harian + simulator |
| **test/CI** | Vitest + Supertest | Emulator (dijalankan di CI) | Uji otomatis |
| **prod** | Container Docker | Proyek Firebase asli | Pilot/produksi |

Perintah utama: `npm run dev` (frontend + backend + emulator), `npm run build`, `npm run lint`, `npm run test`, `npm run seed:admin`, `npm run sim -w simulator`.

### 14.2 Opsi hosting produksi *(butuh keputusan — Q11)*
| Opsi | Cocok bila | Catatan |
|---|---|---|
| **A. VPS Ubuntu + Docker Compose + Caddy** (usulan bawaan) | Server milik dinas/kampus, sesuai SRS (Ubuntu Server) | Caddy memberi HTTPS otomatis dan menyajikan build React + proxy `/api`; **bisa dengan Spark** |
| B. Firebase Hosting + Cloud Run | Ingin serverless dan satu ekosistem | **Wajib Blaze**; rewrite `/api/**` ke Cloud Run menjaga satu origin; nama cookie `__session` sudah sesuai (AD-03) |

Keduanya memakai image Docker yang sama; backend tidak menyimpan state di disk. Selama tahap simulasi cukup menjalankan **dev + emulator** tanpa hosting.

### 14.3 CI (usulan)
Pada setiap *pull request*: `npm ci` → `lint` → `build` (frontend + backend) → `test` dengan emulator → `npm audit --omit=dev`. Template mewajibkan `build` dan `lint` lulus setelah setiap perubahan (AGENTS.md TailAdmin).

---

## 15. Pengujian

| Level | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | Modul fuzzy (seluruh tabel PRD 7.4 + batas), validasi zod, util cache/ETag, pembuat token perangkat |
| Integrasi | Vitest + Supertest + Emulator | Auth (register/login/nonaktif), RBAC (pengguna → `/users` = 403), CRUD + E-08, telemetri idempoten, alur manual-watering, notifikasi tanpa duplikat |
| End-to-end ringan | Simulator ESP32 + skrip | Telemetri berpola → dashboard menampilkan data & riwayat |
| UI | Pemeriksaan manual per halaman (360 px & 1366×768), kontras & pesan error | Template tidak punya suite uji; Playwright dapat ditambahkan kemudian (S) |

Kriteria selesai fase: `build`, `lint`, dan `test` lulus.

---

## 16. Observabilitas

- `GET /healthz` (proses hidup, koneksi Firestore ok) untuk pemantau/Docker `HEALTHCHECK`.
- Log JSON terstruktur dengan `requestId`; peringatan khusus untuk kuota Firestore, lonjakan 401/403, dan perangkat yang sering offline.
- Metrik sederhana ditulis ke log (jumlah telemetri/menit, latensi endpoint perangkat) memenuhi target NFR-03 (≤ 1 detik p95).

---

## 17. Risiko, Batasan, dan Jalur Naik Kelas

| Hal | Dampak | Penanganan sekarang | Jalur naik kelas |
|---|---|---|---|
| Satu instance | Server mati = layanan terhenti | Restart otomatis container + `/healthz` | Cloud Run/VM ganda + *lease* penjadwal di Firestore + cache berbasis listener |
| Polling 10 detik | Jeda tampilan | Cukup untuk data per-menit | SSE dari cache (mudah karena cache sudah ada) |
| Model *pull* untuk siram manual | Perintah tertunda ≤ interval | Status “menunggu perangkat” + kedaluwarsa | Interval pendek saat ada perintah, atau MQTT bila IoT setuju |
| Sering siram bila tanah tetap kering | Boros air | Parameter durasi maksimum | Tambah “jeda minimum antar siram” (usul ke `rules.md`/tim IoT) |
| Kuota Spark | Layanan terbatas | Cache + rollup + retensi | Pindah Blaze + anggaran |
| Email reset memakai template Firebase | Tampilan email standar | Cukup v1 | Template kustom / SMTP sendiri |
| Notifikasi hanya di aplikasi | Pengguna tidak sedang membuka web | Sesuai PRD FR-40 | FCM/WhatsApp/email (FR-42) |
| Login via REST (bukan SDK) | Kode ekstra | Diuji integrasi | Beralih ke SDK klien bila terbukti merepotkan (kontrak API tetap) |

---

## 18. Keputusan yang Masih Perlu Jawaban

Sisanya memakai usulan bawaan; koreksi bila tidak sesuai.

| # | Pertanyaan | Usulan bawaan |
|---|---|---|
| Q3 | Polling atau SSE untuk dashboard? | **Diputuskan di sini: polling 10 detik** (AD-05) |
| Q10 | Siapa boleh melihat **audit log**? | Admin saja (memuat aksi kelola akun) |
| Q11 | Target hosting produksi: **VPS + Docker** atau **Firebase Hosting + Cloud Run**? | VPS + Docker (cocok dengan SRS & Spark); dapat ditunda sampai simulasi selesai |
| Q12 | Rencana paket Firebase untuk produksi: **Spark** (gratis, terbatas) atau **Blaze** (anggaran + backup)? | Spark untuk simulasi/pilot, Blaze untuk produksi |
| Q13 | Masa sesi login | 7 hari |
| Q5 | (dari PRD) Pengaman hujan/tandon/durasi maksimum di server dan ESP32 | Keduanya |

---

## 19. Jejak ke PRD

| Keputusan / kebutuhan PRD | Dipenuhi oleh |
|---|---|
| D3, Q2 — Firebase, frontend lewat Express | Prinsip 1, AD-01…04, bagian 8, 12, 13 |
| D4 — React/Vite/Tailwind + Express | Bagian 4, 5, 6, 7 |
| D5, Q1 — Register langsung aktif, peran pengguna | Bagian 8.2 |
| D6, D7 — Fitur sama, hanya Kelola Akun untuk admin | Bagian 8.3, 11 |
| D8 — Tema hijau | Bagian 6.1 (detail `design.md`) |
| D10 — Ekspor data | Bagian 11 (Laporan), 12 |
| D11 — Server menghitung, ESP32 pengaman lokal | Bagian 9, 10 |
| Q6 — Fuzzy 30/45/60 sebagai konfigurasi | Bagian 10 |
| FR-01…07 | Bagian 8 |
| FR-10…16 | Bagian 6.3–6.4, 9, 12 |
| FR-20…23 | Bagian 9.2 |
| FR-30…32 | Bagian 11, 12 |
| FR-40…41 | Bagian 9.4 |
| FR-50…56 | Bagian 11, 9.3 (kalibrasi di `config`) |
| FR-61 | Bagian 11 (audit), 13 |
| NFR-01…11 | Bagian 12, 13, 14, 15, 16 |
| SI-01…SI-03 | Bagian 9.3 |
| Fase 0–5 (PRD 13) | Struktur repo bagian 5 dan CI bagian 14.3 |
