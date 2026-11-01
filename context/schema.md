# Schema — GREENFLOW

> **Versi:** 0.1 · **Tanggal:** 2 November 2026
> **Bergantung pada:** `PRD.md` v0.2, `architecture.md` v0.1
> **Dokumen berikutnya:** `rules.md` (aturan kode & proses) → `design.md`
> **Cakupan:** struktur Firestore, kontrak data API, indeks, retensi, dan invariant. Aturan akses runtime ada di `architecture.md` bagian 8–9; aturan keamanan Firestore ditulis ringkas di sini dan diperjelas saat implementasi.

---

## 1. Prinsip Data

1. **Firestore adalah satu-satunya penyimpanan data aplikasi.** Firebase Auth menyimpan identitas dan kata sandi; Express memegang seluruh akses data.
2. **Klien tidak pernah menyentuh Firestore.** `firestore.rules` = `allow read, write: if false;`. Semua baca/tulis lewat Admin SDK di Express.
3. **Waktu disimpan UTC** sebagai `Timestamp` Firestore. API mengirim ISO 8601 UTC; UI menampilkan WITA (`Asia/Makassar`).
4. **ID deterministik untuk data idempoten** (telemetri, rollup, status baca), ID otomatis untuk data lain.
5. **Denormalisasi terkendali.** `lahanId`/`perangkatId` disalin ke dokumen anak agar query dan RBAC tidak perlu join. Nilai yang cepat berubah disimpan di dokumen status perangkat, bukan dihitung ulang dari riwayat.
6. **Tidak ada array yang tumbuh tanpa batas.** Daftar besar (riwayat, pembacaan, notifikasi) selalu berupa koleksi.
7. **Penghapusan aman.** Data yang masih direferensikan ditolak (`E-08`) dan disarankan dinonaktifkan; jejak audit dianonimkan, bukan dihapus mentah.

### 1.1 Konvensi penamaan

| Konteks | Konvensi | Contoh |
|---|---|---|
| Koleksi Firestore | `camelCase` jamak | `auditLogs`, `readingRollups` |
| Field dokumen | `camelCase`; istilah domain Indonesia bila sudah lazim | `nama`, `lahanId`, `peran`, `dibuatPada` |
| ID dokumen | lihat tabel 3.1 | `gf-01_20261101T143000Z` |
| API JSON | `camelCase` | `moisturePct`, `durationSec` |
| Path API | Bahasa Indonesia untuk domain, Inggris untuk istilah teknis yang sudah ditetapkan | `/lahan`, `/devices`, `/waterings` |
| Enum | `lower_snake` atau kata Indonesia huruf kecil | `otomatis`, `manual`, `tanah_kering` |

### 1.2 Representasi waktu dan angka

- Firestore: `Timestamp` (UTC).
- API: string ISO 8601 dengan `Z`, mis. `2026-11-01T14:30:00.000Z`.
- UI: `dd MMM yyyy, HH.mm` WITA; tanggal saja `dd MMM yyyy`.
- Persen: angka `0–100`, satu desimal di UI, disimpan tanpa pembulatan paksa.
- Durasi: bilangan bulat detik.
- ADC ESP32: bilangan bulat `0–4095` (12-bit).
- Uang/luas: `luasM2` angka `> 0` atau `null`.

---

## 2. Peta Koleksi

```text
users/{uid}
lahan/{lahanId}
  └─ parameter (embedded map)
devices/{kodePerangkat}          # pengendali, sensor, pompa
  └─ statusTerakhir (embedded map, pengendali)
readings/{kodePerangkat}_{deviceReadAt}
readingRollups/{kodePerangkat}_{YYYYMMDDHH}
waterings/{wateringId}
commands/{commandId}
notifications/{notificationId}
notificationReads/{uid}
calibrations/{calibrationId}
auditLogs/{auditId}
```

| Koleksi | Isi | Perkiraan laju tulis | Retensi |
|---|---|---|---|
| `users` | akun dan peran | rendah | selama akun ada |
| `lahan` | data lahan + parameter | rendah | selama lahan ada |
| `devices` | pengendali/sensor/pompa + status terakhir | 1 tulis/telemetri | selama perangkat ada |
| `readings` | telemetri mentah | 1/telemetri | 90 hari (`expireAt`) |
| `readingRollups` | ringkasan per jam | 24/hari/perangkat | 400 hari |
| `waterings` | riwayat penyiraman | per kejadian | 2 tahun |
| `commands` | perintah siram (fuzzy/manual) | per kejadian | 90 hari setelah selesai |
| `notifications` | notifikasi global | per transisi kondisi | 180 hari |
| `notificationReads` | penanda baca per pengguna | per klik “tandai dibaca” | selama akun ada |
| `calibrations` | riwayat kalibrasi sensor | jarang | 2 tahun |
| `auditLogs` | log aksi penting | rendah | 365 hari |

---

## 3. Definisi Koleksi

### 3.1 `users/{uid}`

Dokumen pengguna; `uid` sama dengan Firebase Auth UID.

| Field | Tipe | Wajib | Aturan |
|---|---|:-:|---|
| `uid` | string | ✅ | sama dengan ID dokumen |
| `nama` | string | ✅ | 1–100 karakter, di-trim |
| `email` | string | ✅ | lowercase, unik di Firebase Auth |
| `peran` | `"admin" \| "pengguna"` | ✅ | tidak pernah diterima dari body register |
| `status` | `"aktif" \| "nonaktif"` | ✅ | default `aktif` saat register |
| `dibuatPada` | Timestamp | ✅ | waktu register |
| `diperbaruiPada` | Timestamp | ✅ | setiap perubahan |
| `terakhirMasukPada` | Timestamp \| null | ✅ | diisi saat login berhasil |
| `dinonaktifkanPada` | Timestamp \| null | ✅ | diisi saat status → nonaktif |
| `dinonaktifkanOleh` | string \| null | ✅ | uid admin |
| `versiSkema` | number | ✅ | mulai `1` |

**Invariant**
- Minimal satu `admin` berstatus `aktif` harus selalu ada. Operasi hapus/turunkan/nonaktifkan admin terakhir ditolak `E-08` (cek dalam transaksi).
- `peran` disalin ke custom claim `role`; dokumen ini tetap sumber kebenaran saat request (AD-04).
- Email di Firebase Auth dan field `email` harus sama; perubahan email hanya lewat alur khusus (di luar v1).
- Hapus akun: hapus Auth user + dokumen; `auditLogs` mempertahankan aksi dengan identitas dianonimkan.

**Indeks:** tidak ada indeks komposit wajib. Daftar pengguna diurutkan `nama`; pencarian memakai prefix `nama`/`email` di sisi server (dataset kecil).

---

### 3.2 `lahan/{lahanId}`

| Field | Tipe | Wajib | Aturan |
|---|---|:-:|---|
| `nama` | string | ✅ | 1–100 karakter |
| `lokasi` | string | ✅ | 1–200 karakter |
| `luasM2` | number \| null | ✅ | `> 0` bila diisi |
| `status` | `"aktif" \| "nonaktif"` | ✅ | default `aktif` |
| `parameter` | map | ✅ | lihat 3.2.1 |
| `dibuatPada` | Timestamp | ✅ | |
| `diperbaruiPada` | Timestamp | ✅ | |
| `dibuatOleh` | string | ✅ | uid |
| `diperbaruiOleh` | string | ✅ | uid |

#### 3.2.1 `parameter` (embedded)

Parameter melekat pada lahan (AD-13). Nilai bawaan = PRD Q6; dapat diubah lewat `/parameter` (FR-54, FR-55).

| Field | Tipe | Bawaan | Aturan |
|---|---|---:|---|
| `ambangKering` | number | `30` | `0 < nilai < titikTengah` |
| `titikTengah` | number | `45` | `ambangKering < nilai < ambangCukup` |
| `ambangCukup` | number | `60` | `titikTengah < nilai ≤ 100` |
| `maxDurationSec` | integer | `20` | `1–120` |
| `intervalSec` | integer | `300` | `60–600` (1–10 menit) |
| `fuzzy` | map | lihat bawah | keluaran zero-order Sugeno |
| `fuzzy.keringSec` | number | `20` | `0–maxDurationSec` |
| `fuzzy.lembapSec` | number | `5` | `0–maxDurationSec` |
| `fuzzy.basahSec` | number | `0` | `0–maxDurationSec` |
| `diperbaruiPada` | Timestamp | — | |

**Invariant validasi (`E-07`)**
- `ambangKering < titikTengah < ambangCukup`, semuanya `0–100`.
- `maxDurationSec ≥ max(fuzzy.keringSec, fuzzy.lembapSec, fuzzy.basahSec)`.
- Bila `titikTengah` tidak dikirim, server menghitung `(ambangKering + ambangCukup) / 2`.
- Reset fuzzy mengembalikan seluruh `parameter` ke `DEFAULT_PARAMETERS` + `DEFAULT_FUZZY_CONFIG`.

**Indeks:** `status ASC, nama ASC` (daftar aktif).

**Hapus lahan:** ditolak `E-08` bila masih ada `devices` aktif/nonaktif, `readings`, `waterings`, atau `commands` yang merujuk. Sarankan nonaktifkan.

---

### 3.3 `devices/{kodePerangkat}`

Satu dokumen = satu unit fisik. **ID dokumen = `kodePerangkat`** agar unik secara alami dan autentikasi perangkat O(1). Kode **tidak boleh diubah** setelah dibuat (buat perangkat baru bila perlu).

| Field | Tipe | Wajib | Aturan |
|---|---|:-:|---|
| `kodePerangkat` | string | ✅ | `^[a-z0-9][a-z0-9-]{2,31}$`; sama dengan ID |
| `nama` | string | ✅ | 1–100 karakter |
| `tipe` | `"pengendali" \| "sensor" \| "pompa"` | ✅ | satu pengendali per unit ESP32 |
| `indukId` | string \| null | ✅ | `null` untuk pengendali; kode pengendali untuk sensor/pompa |
| `lahanId` | string | ✅ | harus lahan yang ada dan aktif |
| `status` | `"aktif" \| "nonaktif"` | ✅ | default `aktif` |
| `mode` | `"otomatis" \| "manual"` | pengendali | default `otomatis` |
| `tokenHash` | string \| null | pengendali | SHA-256 hex; `null` = token dicabut |
| `tokenHint` | string \| null | pengendali | 4 karakter terakhir untuk ditampilkan, bukan rahasia |
| `tokenDibuatPada` | Timestamp \| null | pengendali | |
| `tokenDiputarPada` | Timestamp \| null | pengendali | |
| `kalibrasi` | map \| null | sensor | `{ adcKering, adcBasah, diperbaruiPada }` |
| `statusTerakhir` | map \| null | pengendali | lihat 3.3.1 |
| `versiFirmware` | string \| null | — | dari telemetri terakhir |
| `dibuatPada` | Timestamp | ✅ | |
| `diperbaruiPada` | Timestamp | ✅ | |
| `dibuatOleh` | string | ✅ | uid |

#### 3.3.1 `statusTerakhir` (embedded, hanya pengendali)

Ditulis *write-through* saat telemetri masuk; dashboard membacanya dari cache.

| Field | Tipe | Keterangan |
|---|---|---|
| `readAt` | Timestamp | waktu baca efektif (UTC) |
| `receivedAt` | Timestamp | waktu diterima server |
| `moisturePct` | number | 0–100 |
| `adcRaw` | number \| null | 0–4095 |
| `pumpState` | `"ON" \| "OFF"` | status pompa terakhir |
| `sensorFault` | boolean | pembacaan di luar rentang / ADC mentok |
| `online` | boolean | dihitung dari `lastSeenAt` |
| `lastSeenAt` | Timestamp | telemetri terakhir |
| `intervalSec` | integer | salinan interval lahan saat itu |
| `flags` | map | `{ kering, tandonRendah, hujan, sensorFault }` boolean, untuk anti-spam notifikasi |
| `rssi` | number \| null | dBm |
| `seq` | number \| null | nomor urut firmware |

#### 3.3.2 Token perangkat

- Format token: `{kodePerangkat}.{rahasia}`; rahasia = 32 byte acak, di-encode base64url.
- Yang disimpan: `tokenHash = SHA-256(token)` (hex) dan `tokenHint` = 4 karakter terakhir token.
- Verifikasi: cari dokumen berdasarkan kode, hitung hash, bandingkan dengan `crypto.timingSafeEqual`.
- `tokenHash = null` berarti token dicabut; perangkat tidak bisa mengirim data sampai token baru dibuat/diputar.
- Token hanya dikembalikan **sekali** pada respons pembuatan/rotasi. Tidak pernah masuk log, audit, atau respons daftar.

#### 3.3.3 Aturan per tipe

| Tipe | Token | Kalibrasi | `statusTerakhir` | Anak |
|---|:-:|:-:|:-:|---|
| `pengendali` | ✅ | ❌ | ✅ | boleh punya sensor/pompa |
| `sensor` | ❌ | ✅ | ❌ | `indukId` wajib |
| `pompa` | ❌ | ❌ | ❌ | `indukId` wajib |

- Satu pengendali dapat memiliki 0–2 pompa (A2: 1–2 kanal relay) dan 1–N sensor.
- Sensor/pompa tidak boleh menjadi `indukId` perangkat lain.
- `mode` hanya bermakna pada pengendali.
- **Hapus perangkat** ditolak `E-08` bila punya `readings`, `waterings`, atau `commands`; sarankan `status = "nonaktif"`. Menghapus pengendali juga ditolak bila masih punya anak.

**Indeks:** `lahanId ASC, tipe ASC, status ASC`; `indukId ASC`.

---

### 3.4 `readings/{readingId}`

Telemetri mentah dari pengendali.

**ID dokumen:** `{kodePerangkat}_{deviceReadAt}` dengan `deviceReadAt` diformat `YYYYMMDDTHHmmssSSSZ` (AD-11). Contoh: `gf-01_20261101T143000000Z`.

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `perangkatId` | string | ✅ | kode pengendali |
| `lahanId` | string | ✅ | denormalisasi |
| `deviceReadAt` | Timestamp | ✅ | waktu baca dari ESP32 (dasar ID) |
| `readAt` | Timestamp | ✅ | waktu efektif untuk query/grafik |
| `receivedAt` | Timestamp | ✅ | waktu server |
| `seq` | number \| null | — | nomor urut firmware |
| `moisturePct` | number | ✅ | 0–100 |
| `adcRaw` | number \| null | — | 0–4095 |
| `pumpState` | `"ON" \| "OFF"` | ✅ | status saat baca |
| `optional` | map \| null | — | `{ airTempC, airHumidityPct, rain, tankLow, flowLiters }` |
| `fw` | string \| null | — | versi firmware |
| `rssi` | number \| null | — | dBm |
| `clockSkew` | boolean | ✅ | `true` bila selisih > 5 menit |
| `sensorFault` | boolean | ✅ | |
| `fuzzy` | map \| null | — | `{ muKering, muLembap, muBasah, label, rawSec, durationSec }` |
| `commandId` | string \| null | — | perintah yang dihasilkan/dipakai |
| `expireAt` | Timestamp | ✅ | `receivedAt + 90 hari` untuk TTL |

**Aturan**
- Bila `|deviceReadAt − now| > 5 menit`, `readAt = receivedAt` dan `clockSkew = true`; ID tetap memakai `deviceReadAt` agar retry idempoten.
- Duplikat (`ALREADY_EXISTS`) diperlakukan sukses: tidak menulis ulang, tidak menjalankan fuzzy lagi. Respons memuat `duplicate: true`.
- `moisturePct` di luar 0–100 atau `adcRaw` mentok di 0/4095 → `sensorFault = true`, fuzzy tidak menyiram, notifikasi `sensor_bermasalah`.
- `optional` hanya menyimpan kunci yang dikirim.

**Indeks**
- `lahanId ASC, readAt DESC`
- `perangkatId ASC, readAt DESC`
- (opsional untuk laporan) `lahanId ASC, readAt ASC`

---

### 3.5 `readingRollups/{rollupId}`

Ringkasan per jam untuk grafik 7 hari dan laporan. ID: `{kodePerangkat}_{YYYYMMDDHH}` (UTC).

| Field | Tipe | Keterangan |
|---|---|---|
| `perangkatId` | string | |
| `lahanId` | string | |
| `bucketStart` | Timestamp | awal jam UTC |
| `bucketEnd` | Timestamp | akhir jam UTC |
| `count` | number | jumlah pembacaan |
| `sumMoisture` | number | untuk menggabungkan bucket |
| `moistureMin` | number | |
| `moistureMax` | number | |
| `moistureAvg` | number | `sumMoisture / count` |
| `lastMoisturePct` | number | |
| `lastReadAt` | Timestamp | |
| `expireAt` | Timestamp | `bucketStart + 400 hari` |

**Indeks:** `lahanId ASC, bucketStart DESC`; `perangkatId ASC, bucketStart DESC`.

Job `hourly-rollup` membuat/menimpa bucket jam sebelumnya secara idempoten. Bila satu jam tidak punya data, dokumen tidak dibuat.

---

### 3.6 `waterings/{wateringId}`

Riwayat penyiraman, dibuat dari laporan perangkat (SI-03).

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `lahanId` | string | ✅ | |
| `perangkatId` | string | ✅ | pengendali |
| `commandId` | string \| null | ✅ | `null` bila laporan tanpa perintah |
| `pemicu` | `"otomatis" \| "manual"` | ✅ | |
| `dimintaOleh` | string \| null | — | uid untuk manual |
| `namaDimintaOleh` | string \| null | — | snapshot nama |
| `startedAt` | Timestamp | ✅ | |
| `endedAt` | Timestamp | ✅ | |
| `durationSec` | integer | ✅ | `≥ 0`, dihitung dari laporan |
| `moistureBeforePct` | number \| null | — | |
| `moistureAfterPct` | number \| null | — | |
| `status` | `"selesai" \| "gagal" \| "dibatalkan"` | ✅ | |
| `fuzzy` | map \| null | — | snapshot konfigurasi/hasil saat perintah dibuat |
| `catatan` | string \| null | — | alasan gagal/batal |
| `dibuatPada` | Timestamp | ✅ | |

**Aturan**
- Satu `commandId` hanya boleh menghasilkan satu `waterings` (idempoten; cek `commandId` + `perangkatId`).
- `durationSec` dihitung server dari `endedAt − startedAt`, bukan dari input klien; deviasi > 2 detik dari perintah dicatat di `catatan`.
- Manual: `pemicu = "manual"` dan `dimintaOleh` wajib.
- Otomatis: `pemicu = "otomatis"`, `dimintaOleh = null`, `fuzzy` wajib.

**Indeks:** `lahanId ASC, startedAt DESC`; `perangkatId ASC, startedAt DESC`; `pemicu ASC, startedAt DESC`; `commandId ASC`.

---

### 3.7 `commands/{commandId}`

Perintah siram yang dikirim ke perangkat (model *pull*).

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `perangkatId` | string | ✅ | pengendali |
| `lahanId` | string | ✅ | |
| `sumber` | `"fuzzy" \| "manual"` | ✅ | |
| `pump` | `"ON" \| "OFF"` | ✅ | v1 hanya `ON` untuk siram |
| `durationSec` | integer | ✅ | `1–maxDurationSec` |
| `status` | `"menunggu" \| "terkirim" \| "dijalankan" \| "selesai" \| "kedaluwarsa" \| "dibatalkan" \| "gagal"` | ✅ | |
| `dimintaOleh` | string \| null | — | uid untuk manual |
| `dimintaPada` | Timestamp | ✅ | |
| `kedaluwarsaPada` | Timestamp | ✅ | manual: `+15 menit`; fuzzy: `+2×interval` |
| `terkirimPada` | Timestamp \| null | — | saat masuk respons telemetri |
| `mulaiPada` | Timestamp \| null | — | dari laporan |
| `selesaiPada` | Timestamp \| null | — | dari laporan |
| `fuzzy` | map \| null | — | snapshot untuk `sumber = fuzzy` |
| `catatan` | string \| null | — | alasan batal/gagal |

**Aturan**
- Manual hanya boleh dibuat bila perangkat `status = "aktif"`, `online = true`, `mode = "manual"`, dan `flags.tandonRendah = false` (bila sensor ada). Jika tidak, tolak dengan pesan spesifik (bukan `E-07` generik).
- Fuzzy membuat command hanya bila `durationSec > 0`; command otomatis langsung `terkirim` pada respons yang sama.
- Hanya satu command manual `menunggu`/`terkirim` per pengendali pada satu waktu.
- Job `command-expiry` (atau evaluasi saat telemetri) mengubah `menunggu`/`terkirim` yang lewat `kedaluwarsaPada` menjadi `kedaluwarsa`.
- Status akhir `selesai`/`gagal` diisi dari laporan SI-03; `waterings` dibuat pada saat yang sama.

**Indeks:** `perangkatId ASC, dimintaPada DESC`; `lahanId ASC, dimintaPada DESC`; `status ASC, kedaluwarsaPada ASC`.

---

### 3.8 `notifications/{notificationId}`

Notifikasi global; status baca per pengguna terpisah.

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `tipe` | `"tanah_kering" \| "tandon_rendah" \| "perangkat_offline" \| "sensor_bermasalah"` | ✅ | |
| `tingkat` | `"info" \| "peringatan" \| "kritis"` | ✅ | |
| `judul` | string | ✅ | ringkas, Bahasa Indonesia |
| `pesan` | string | ✅ | menyebut lahan/perangkat |
| `lahanId` | string \| null | ✅ | |
| `perangkatId` | string \| null | ✅ | |
| `dedupKey` | string | ✅ | `{tipe}:{perangkatId}` |
| `aktif` | boolean | ✅ | `true` selama kondisi berlangsung |
| `metadata` | map \| null | — | mis. `{ moisturePct: 18.2 }` |
| `dibuatPada` | Timestamp | ✅ | |
| `selesaiPada` | Timestamp \| null | ✅ | saat kondisi pulih |
| `expireAt` | Timestamp | ✅ | `dibuatPada + 180 hari` |

**Aturan anti-spam**
- Notifikasi baru hanya dibuat pada transisi kondisi `false → true`.
- Sebelum membuat, cek `dedupKey` + `aktif = true`; bila ada, jangan buat baru.
- Saat kondisi pulih (`true → false`), set `aktif = false`, `selesaiPada = now`; **tidak** membuat notifikasi pemulihan.
- `tanah_kering` memakai ambang `ambangKering` lahan; histeresis 2 poin untuk mencegah kedip di sekitar ambang (mis. aktif < 30, pulih ≥ 32).
- `perangkat_offline` bila `now − lastSeenAt > 2 × intervalSec` (job tiap menit).

**Indeks:** `aktif ASC, dibuatPada DESC`; `lahanId ASC, dibuatPada DESC`; `dedupKey ASC, aktif ASC`.

---

### 3.9 `notificationReads/{uid}`

Penanda “sudah dibaca sampai kapan” per pengguna. Satu dokumen per pengguna.

| Field | Tipe | Keterangan |
|---|---|---|
| `userId` | string | sama dengan ID |
| `lastReadAt` | Timestamp | semua notifikasi dengan `dibuatPada ≤ lastReadAt` dianggap dibaca |
| `diperbaruiPada` | Timestamp | |

**Aturan**
- `POST /notifications/read` tanpa ID menandai semua notifikasi saat ini terbaca (`lastReadAt = now`).
- Badge belum dibaca = jumlah `notifications` dengan `dibuatPada > lastReadAt` (maks. 99+).
- Bila `lastReadAt` belum ada, semua notifikasi dianggap belum dibaca.

**Catatan:** pendekatan ini cukup untuk v1 dan hemat dokumen. Bila nanti butuh “baca per notifikasi”, tambahkan `notificationReads/{uid}/items/{notificationId}` tanpa mengubah koleksi notifikasi.

---

### 3.10 `calibrations/{calibrationId}`

Riwayat kalibrasi sensor (FR-56).

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `perangkatId` | string | ✅ | kode sensor |
| `lahanId` | string | ✅ | denormalisasi |
| `adcKering` | integer | ✅ | 0–4095 |
| `adcBasah` | integer | ✅ | 0–4095 |
| `catatan` | string \| null | — | maks. 200 karakter |
| `dibuatOleh` | string | ✅ | uid |
| `dibuatPada` | Timestamp | ✅ | |

**Aturan**
- `adcKering > adcBasah` (sensor kapasitif: kering = nilai ADC lebih tinggi).
- Nilai terbaru disalin ke `devices/{perangkatId}.kalibrasi`.
- Nilai dikirim ke ESP32 pada respons telemetri berikutnya (`config.calibration`).
- Hanya untuk `tipe = "sensor"`.

**Indeks:** `perangkatId ASC, dibuatPada DESC`; `lahanId ASC, dibuatPada DESC`.

---

### 3.11 `auditLogs/{auditId}`

Log aksi penting (FR-61). Hanya admin dapat membaca (Q10).

| Field | Tipe | Wajib | Keterangan |
|---|---|:-:|---|
| `actorId` | string \| null | ✅ | uid; `null` untuk sistem |
| `actorNama` | string | ✅ | snapshot; dianonimkan bila akun dihapus |
| `actorPeran` | `"admin" \| "pengguna" \| "sistem"` | ✅ | |
| `aksi` | string | ✅ | lihat daftar di bawah |
| `entitasTipe` | string | ✅ | `user`, `lahan`, `device`, `parameter`, `command`, `calibration` |
| `entitasId` | string | ✅ | |
| `ringkasan` | string | ✅ | kalimat pendek Bahasa Indonesia |
| `perubahan` | map \| null | — | `{ sebelum, sesudah }` yang sudah disanitasi |
| `ip` | string \| null | — | |
| `userAgent` | string \| null | — | |
| `requestId` | string \| null | — | korelasi log pino |
| `dibuatPada` | Timestamp | ✅ | |

**Aksi minimum:** `user.create`, `user.update`, `user.disable`, `user.enable`, `user.delete`, `user.reset_password`, `role.change`, `lahan.create`, `lahan.update`, `lahan.delete`, `device.create`, `device.update`, `device.delete`, `device.token.rotate`, `device.token.revoke`, `parameter.update`, `parameter.reset`, `calibration.create`, `watering.manual`, `mode.update`.

**Aturan**
- Tidak ada update/delete lewat API; dokumen imutabel.
- Jangan menyimpan kata sandi, token, cookie, atau `Authorization`.
- Saat akun dihapus: `actorNama` → `"Akun dihapus"`, `actorId` dipertahankan sebagai uid (bukan PII), `perubahan` dibersihkan dari nama/email.
- Retensi 365 hari (job `retention`).

**Indeks:** `dibuatPada DESC`; `actorId ASC, dibuatPada DESC`; `entitasTipe ASC, entitasId ASC, dibuatPada DESC`.

---

## 4. Diagram Relasi

```mermaid
erDiagram
  users ||--o{ auditLogs : "actor"
  users ||--o{ waterings : "manual"
  users ||--|| notificationReads : "read marker"
  lahan ||--o{ devices : "memiliki"
  lahan ||--o{ waterings : "riwayat"
  lahan ||--o{ notifications : "konteks"
  devices ||--o{ readings : "telemetri"
  devices ||--o{ readingRollups : "ringkasan"
  devices ||--o{ commands : "perintah"
  devices ||--o{ calibrations : "kalibrasi"
  devices ||--o{ waterings : "eksekusi"
  commands ||--o| waterings : "hasil"
```

---

## 5. Transaksi dan Konsistensi

| Operasi | Batas transaksi | Catatan |
|---|---|---|
| Register | Auth `createUser` → dokumen `users` → custom claim | Bila Firestore gagal, hapus Auth user (kompensasi) |
| Nonaktifkan pengguna | Dokumen `users` + `disabled` Auth + `revokeRefreshTokens` | Cache pengguna diperbarui via listener ≤ ~1 detik |
| Hapus/turunkan admin | Baca jumlah admin aktif + tulis dalam transaksi | Tolak `E-08` bila admin terakhir |
| Telemetri | `create` reading + update `devices.statusTerakhir` | Satu transaksi; duplikat = sukses idempoten |
| Command manual | Cek perangkat/mode/flag + `create` command | Transaksi singkat; cegah dua command manual aktif |
| Laporan siram | Update command + `create` watering | Cek `commandId` belum punya watering |
| Rollup | Baca rentang readings + set rollup | Idempoten; aman diulang |
| Notifikasi | Cek `dedupKey` aktif + `create`/update | Bisa di luar transaksi dengan guard idempoten |

**Konsistensi yang dapat ditunda:** cache memori (dashboard, pengguna, perangkat) adalah turunan; sumber kebenaran tetap Firestore. Cache di-*warm* saat start dan diperbarui lewat listener/write-through.

---

## 6. Indeks dan TTL

### 6.1 Indeks komposit wajib

| Koleksi | Field (urut) | Dipakai untuk |
|---|---|---|
| `readings` | `lahanId ASC, readAt DESC` | grafik & ekspor per lahan |
| `readings` | `perangkatId ASC, readAt DESC` | diagnostik perangkat |
| `readingRollups` | `lahanId ASC, bucketStart DESC` | grafik 7 hari |
| `readingRollups` | `perangkatId ASC, bucketStart DESC` | laporan perangkat |
| `waterings` | `lahanId ASC, startedAt DESC` | riwayat + filter lahan |
| `waterings` | `perangkatId ASC, startedAt DESC` | riwayat perangkat |
| `waterings` | `pemicu ASC, startedAt DESC` | filter pemicu |
| `commands` | `perangkatId ASC, dimintaPada DESC` | status perintah |
| `commands` | `status ASC, kedaluwarsaPada ASC` | job kedaluwarsa |
| `notifications` | `aktif ASC, dibuatPada DESC` | daftar notifikasi |
| `notifications` | `dedupKey ASC, aktif ASC` | anti-spam |
| `devices` | `lahanId ASC, tipe ASC, status ASC` | daftar perangkat per lahan |
| `calibrations` | `perangkatId ASC, dibuatPada DESC` | riwayat kalibrasi |
| `auditLogs` | `dibuatPada DESC` | daftar audit |
| `auditLogs` | `entitasTipe ASC, entitasId ASC, dibuatPada DESC` | audit per entitas |

### 6.2 TTL Firestore (`expireAt`)

| Koleksi | Field | Retensi |
|---|---|---|
| `readings` | `expireAt` | 90 hari |
| `readingRollups` | `expireAt` | 400 hari |
| `notifications` | `expireAt` | 180 hari |
| `commands` | `expireAt` | 90 hari setelah kedaluwarsa/selesai |
| `auditLogs` | `expireAt` | 365 hari (kebijakan, bukan TTL wajib) |

TTL dikonfigurasi di Firebase Console/CLI per collection group. Job `retention` menjadi pelengkap bila TTL belum aktif.

---

## 7. Kontrak Data API

Semua endpoint mengembalikan JSON. Galat memakai bentuk `ApiErrorBody` (`architecture.md` 7.3). DTO tidak pernah memuat `tokenHash`, `password`, cookie, atau field internal lain.

### 7.1 Bentuk DTO utama

```ts
// UserDTO
{ id, nama, email, peran, status, terakhirMasukPada }

// LahanDTO
{ id, nama, lokasi, luasM2, status, parameter, dibuatPada, diperbaruiPada }

// DeviceDTO
{ id, kodePerangkat, nama, tipe, indukId, lahanId, status, mode,
  online, lastSeenAt, statusTerakhir, kalibrasi, tokenHint,
  dibuatPada, diperbaruiPada }
// tokenHash / token plain TIDAK pernah ada di DTO.

// ReadingDTO
{ id, perangkatId, lahanId, readAt, receivedAt, moisturePct, adcRaw,
  pumpState, optional, sensorFault, clockSkew }

// WateringDTO
{ id, lahanId, perangkatId, commandId, pemicu, dimintaOleh, namaDimintaOleh,
  startedAt, endedAt, durationSec, moistureBeforePct, moistureAfterPct,
  status, fuzzy }

// NotificationDTO
{ id, tipe, tingkat, judul, pesan, lahanId, perangkatId, aktif,
  dibuatPada, selesaiPada, sudahDibaca }
```

### 7.2 Telemetri (SI-01)

`POST /api/v1/device/telemetry` · `Authorization: Bearer {kodePerangkat}.{rahasia}`

```json
{
  "readAt": "2026-11-01T14:30:00.000Z",
  "seq": 1284,
  "moisturePct": 38.4,
  "adcRaw": 2410,
  "pumpState": "OFF",
  "optional": {
    "airTempC": 31.2,
    "airHumidityPct": 68,
    "rain": false,
    "tankLow": false,
    "flowLiters": 0
  },
  "fw": "1.0.0",
  "rssi": -61
}
```

Validasi: `readAt` ISO valid; `moisturePct` 0–100; `adcRaw` 0–4095; `pumpState` enum; `optional` hanya kunci yang dikenal; body ≤ 100 KB.

Respons (SI-02):

```json
{
  "ok": true,
  "duplicate": false,
  "serverTime": "2026-11-01T14:30:01.000Z",
  "mode": "otomatis",
  "command": {
    "id": "cmd_8f2",
    "pump": "ON",
    "durationSec": 12,
    "source": "fuzzy"
  },
  "config": {
    "intervalSec": 300,
    "maxDurationSec": 20,
    "calibration": { "adcKering": 3100, "adcBasah": 1350 }
  }
}
```

- `command` = `null` bila tidak ada perintah (mode manual tanpa command, fuzzy 0 detik, hujan, tandon rendah, atau sensor fault).
- Duplikat mengembalikan `duplicate: true`, `command: null`, dan konfigurasi terkini.
- Perangkat dengan token dicabut/nonaktif → `401 AUTH_REQUIRED`; rate limit per token → `429 RATE_LIMITED`.

### 7.3 Laporan siram (SI-03)

`POST /api/v1/device/watering-report`

```json
{
  "commandId": "cmd_8f2",
  "startedAt": "2026-11-01T14:30:03.000Z",
  "endedAt": "2026-11-01T14:30:15.000Z",
  "status": "selesai",
  "moistureBeforePct": 38.4,
  "moistureAfterPct": 41.0
}
```

- `commandId` harus milik perangkat yang sama dan berstatus `terkirim`/`dijalankan`.
- `endedAt > startedAt`; durasi maksimum `maxDurationSec + 5` detik; selisih lebih besar → `status = "gagal"` + catatan.
- Laporan ganda untuk `commandId` yang sama idempoten (tidak membuat `waterings` kedua).

### 7.4 Paginasi dan filter

- Riwayat: `GET /waterings?from&to&lahanId&pemicu&page&pageSize`.
  - `pageSize` bawaan 10, maks. 100; `page` 1-based.
  - Respons: `{ items, page, pageSize, total, totalPages }`.
- Audit: `GET /audit-logs?from&to&actorId&entitasTipe&page`.
- Ekspor: `GET /exports/waterings.csv?from&to&lahanId` (maks. rentang 31 hari).
- Dashboard: `GET /dashboard/summary` mengembalikan `ETag`; klien mengirim `If-None-Match` dan menerima `304` bila tidak berubah.

### 7.5 Aturan validasi ringkas

| Data | Aturan | Kode |
|---|---|---|
| Email | format valid, lowercase, unik | `E-07` / `E-08` |
| Kata sandi | minimal 8 karakter | `E-07` |
| Nama | 1–100 karakter | `E-07` |
| Ambang | `0 < kering < tengah < cukup ≤ 100` | `E-07` |
| Interval | 60–600 detik | `E-07` |
| Durasi | 1–120 detik; keluaran fuzzy ≤ maksimum | `E-07` |
| Kelembapan | 0–100 | `E-07` |
| ADC | 0–4095 | `E-07` |
| Tanggal | ISO 8601; `from ≤ to`; rentang ekspor ≤ 31 hari | `E-07` |
| Token | format `kode.rahasia`; kode terdaftar & aktif | `AUTH_REQUIRED` |
| Hapus data terpakai | ada referensi | `E-08` |
| Admin terakhir | operasi menghilangkan admin aktif terakhir | `E-08` |

---

## 8. Keamanan Data

- **Firestore rules:** tolak semua akses klien; hanya Admin SDK.
- **Field sensitif:** `tokenHash` hanya dibaca `deviceAuth`; tidak pernah dikirim ke klien. Kata sandi tidak pernah disimpan di Firestore.
- **Log redaction:** `authorization`, `cookie`, `password`, `token`, `set-cookie` wajib disensor di pino.
- **Audit:** aksi tulis penting dicatat; perubahan menyimpan sebelum/sesudah yang sudah disanitasi.
- **Privasi (UU PDP):** hanya nama + email; hapus akun menghapus Auth + dokumen pengguna; audit dianonimkan; ekspor hanya untuk pengguna login.
- **Rate limit:** login 5/menit per IP+email, register 10/jam per IP, reset 5/jam per IP, API umum 300/menit per pengguna, telemetri 30/menit per token.

---

## 9. Keputusan yang Dikunci Dokumen Ini

| # | Keputusan | Alasan |
|---|---|---|
| S1 | ID perangkat = `kodePerangkat` | Unik alami, lookup autentikasi O(1), kode tidak diubah |
| S2 | Parameter + fuzzy disimpan embedded di `lahan` | Satu dokumen, satu cache, sesuai AD-13 |
| S3 | Mode di `devices` (pengendali) | AD-13; mode melekat pada unit yang mengeksekusi |
| S4 | Status terakhir embedded di `devices` | Dashboard hemat baca; sumber kebenaran riwayat tetap `readings` |
| S5 | `readings` ID memakai `deviceReadAt` mentah | Retry ESP32 tetap idempoten meski ada clock skew |
| S6 | `commands` menyimpan fuzzy dan manual | Satu model status untuk UI “menunggu → dijalankan” |
| S7 | Baca notifikasi = penanda `lastReadAt` per pengguna | Cukup untuk v1, satu dokumen, badge murah |
| S8 | `notificationReads` bukan subkoleksi | Sesuai daftar koleksi architecture; mudah dihitung |
| S9 | Audit dianonimkan, bukan dihapus | Memenuhi PDP tanpa kehilangan jejak operasional |
| S10 | Retensi via `expireAt` + TTL | NFR-10 dan kuota Firestore |

---

## 10. Jejak ke PRD/Architecture

| Sumber | Dipenuhi |
|---|---|
| PRD FR-01…07 | `users`, status, peran, last-admin invariant |
| PRD FR-10…16 | `devices.statusTerakhir`, `readings`, `readingRollups` |
| PRD FR-20…23 | `commands`, `waterings`, mode |
| PRD FR-30 | `waterings` + indeks filter |
| PRD FR-40…41 | `notifications`, `notificationReads`, `dedupKey` |
| PRD FR-50…56 | `lahan.parameter`, `devices`, `calibrations`, token |
| PRD FR-61 | `auditLogs` |
| PRD bagian 7 | `parameter.fuzzy`, `readings.fuzzy` |
| PRD bagian 8 | ID telemetri, token, payload SI-01…03 |
| Architecture AD-10…14 | token hash, idempotensi, emulator, device model, UTC |
| Architecture bagian 12 | status terakhir, rollup, TTL, indeks |
| NFR-10 | `expireAt` per koleksi |
