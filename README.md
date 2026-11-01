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

## Menjalankan

```bash
nvm use            # memakai versi Node pada .nvmrc
npm install
npm run dev        # backend :3000 + frontend :5173
```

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
