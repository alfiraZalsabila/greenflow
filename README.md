# GREENFLOW

Panel web dan dashboard untuk penyiraman otomatis tanaman sawi (Kelompok 20 TUMBUH).

- **Frontend:** React 19 + Vite + Tailwind CSS v4 + React Router, berbasis TailAdmin Free React.
- **Backend:** Express 5 + TypeScript, satu-satunya pintu ke Firebase.
- **Basis data:** Cloud Firestore + Firebase Authentication (lewat Admin SDK di Express).
- **Firmware:** ESP32, dikerjakan tim IoT (di luar repositori ini).

## Prasyarat

- Node.js **22.12+** (disarankan 24 LTS, lihat `.nvmrc`)
- npm 10+
- Java 21 + Firebase CLI untuk Firebase Emulator Suite

## Menjalankan (lokal dengan Firebase Emulator)

Phase 1 memakai Firebase Auth + Firestore. Selama belum ada project Firebase
sungguhan, jalankan emulator dengan project demo `demo-greenflow`.

```bash
nvm use                    # memakai versi Node pada .nvmrc
npm install

cp backend/.env.example backend/.env
# Isi FIREBASE_WEB_API_KEY bila memakai project Firebase sungguhan.
# Untuk emulator, nilai bawaan sudah cukup (FIREBASE_USE_EMULATOR=true).
# Isi juga ADMIN_SEED_EMAIL + ADMIN_SEED_PASSWORD untuk admin pertama.

npm run emulator           # Auth :9099, Firestore :8080, UI :4000
npm run seed:admin         # buat/promosikan admin pertama
npm run dev                # backend :3000 + frontend :5173
```

Buka <http://localhost:5173>. Frontend mem-proxy `/api` ke backend sehingga
cookie sesi `SameSite=Strict` tetap bekerja pada satu origin.

### Admin pertama

`npm run seed:admin` membaca `ADMIN_SEED_EMAIL` dan `ADMIN_SEED_PASSWORD` dari
`backend/.env`. Bila akun sudah ada, akun tersebut dipromosikan menjadi admin.
Bawaan contoh: `admin@greenflow.local`.

```bash
ADMIN_SEED_PASSWORD=adminrahasia npm run seed:admin
```

Data emulator bersifat sementara dan hilang saat emulator dihentikan. Untuk
mengulang dari awal, jalankan ulang emulator lalu `npm run seed:admin`.

Perintah lain:

```bash
npm run build      # shared → backend → frontend
npm run lint       # oxlint untuk shared/backend, oxlint + eslint untuk frontend
npm run test       # uji backend
```

## Struktur

```text
context/            # PRD, architecture, SRS (sumber kebenaran produk)
frontend/           # React + Vite (TailAdmin)
backend/            # Express API
packages/shared/    # konstanta, kode pesan, skema zod bersama
```

Dokumen produk dan rancangan:

- `context/PRD.md` — kebutuhan produk dan keputusan tim
- `context/architecture.md` — arsitektur, ADR, kontrak API
- `context/schema.md` — struktur Firestore, indeks, retensi, kontrak data
- `context/design.md` — sistem visual, komponen, spesifikasi halaman
