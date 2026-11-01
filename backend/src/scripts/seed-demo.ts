/**
 * Script seed data demo untuk simulasi dashboard
 * Membuat: lahan, perangkat (pengendali + sensor), readings, waterings
 *
 * Jalankan: npx tsx src/scripts/seed-demo.ts
 */

import { initializeApp, cert } from "firebase-admin/app";
import {
  getFirestore,
  FieldValue,
  Timestamp,
  serverTimestamp,
} from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { config } from "dotenv";
import { createHash } from "crypto";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname, "../../.env") });

const projectId = process.env.FIREBASE_PROJECT_ID || "demo-greenflow";
const useEmulator = process.env.FIREBASE_USE_EMULATOR === "true";

if (!projectId) throw new Error("FIREBASE_PROJECT_ID wajib diisi");

const app = initializeApp({
  projectId,
  ...(process.env.FIREBASE_SERVICE_ACCOUNT_JSON && {
    credential: cert(
      JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
    ),
  }),
});

if (useEmulator) {
  const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestoreEmulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  if (authEmulatorHost) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = authEmulatorHost;
  }
  if (firestoreEmulatorHost) {
    process.env.FIRESTORE_EMULATOR_HOST = firestoreEmulatorHost;
  }
}

const db = getFirestore(app);
const auth = getAuth(app);

// ============================================================
// Helpers
// ============================================================

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function generateToken(kodePerangkat: string): string {
  // Format: {kodePerangkat}.{32-byte-base64url}
  const randomBytes = Buffer.from(
    Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))
  );
  const randomBase64Url = randomBytes
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
  return `${kodePerangkat}.${randomBase64Url}`;
}

function nowUtc(): Timestamp {
  return Timestamp.now();
}

// ============================================================
// Main
// ============================================================

async function seedDemo() {
  console.log("📊 Seed data demo GREENFLOW dimulai...\n");

  // 1. Ambil atau buat user admin & pengguna
  console.log("1️⃣  Memastikan pengguna ada...");
  const usersSnap = await db.collection("users").get();
  const users = usersSnap.docs.map((d) => ({
    uid: d.id,
    ...d.data(),
  })) as { uid: string; nama: string; email: string; peran: string }[];

  const admin = users.find((u) => u.peran === "admin");

  if (!admin) {
    console.error("❌ Tidak ada admin. Jalankan seed:admin terlebih dahulu.");
    process.exit(1);
  }

  console.log(`   ✓ Admin: ${admin.nama} (${admin.email})`);

  // Cek atau buat user pengguna (budi@example.com)
  let pengguna = users.find((u) => u.peran === "pengguna");
  const budiEmail = "budi@example.com";
  const budiPassword = "baru12345";

  if (!pengguna || pengguna.email !== budiEmail) {
    console.log("   → Membuat akun pengguna demo...");
    try {
      // Cek apakah user sudah ada di Firebase Auth
      let budiUser;
      try {
        budiUser = await auth.getUserByEmail(budiEmail);
        console.log(`   ✓ User Firebase Auth ada: ${budiEmail}`);
      } catch (err: any) {
        if (err.code === "auth/user-not-found") {
          // Buat user baru di Firebase Auth
          budiUser = await auth.createUser({
            email: budiEmail,
            password: budiPassword,
            displayName: "Budi Santoso",
          });
          console.log(`   ✓ User Firebase Auth dibuat: ${budiEmail}`);
        } else {
          throw err;
        }
      }

      // Buat/update dokumen pengguna di Firestore
      await db.collection("users").doc(budiUser.uid).set({
        uid: budiUser.uid,
        nama: "Budi Santoso",
        email: budiEmail,
        peran: "pengguna",
        status: "aktif",
        dibuatPada: nowUtc(),
        diperbaruiPada: nowUtc(),
        terakhirMasukPada: null,
        dinonaktifkanPada: null,
        dinonaktifkanOleh: null,
        versiSkema: 1,
      });
      console.log(`   ✓ Pengguna Firestore dibuat: ${budiEmail}`);

      pengguna = {
        uid: budiUser.uid,
        nama: "Budi Santoso",
        email: budiEmail,
        peran: "pengguna",
      };
    } catch (err: any) {
      console.error(`   ❌ Gagal membuat pengguna: ${err.message}`);
      process.exit(1);
    }
  } else {
    console.log(`   ✓ Pengguna: ${pengguna.nama} (${pengguna.email})`);
  }

  const demoUid = pengguna.uid;

  // 2. Buat lahan
  console.log("\n2️⃣  Membuat lahan demo...");
  const lahanRef = db.collection("lahan").doc("lh-demo-01");
  await lahanRef.set({
    nama: "Lahan Sawi Demo",
    lokasi: "Parepare, Sulawesi Selatan",
    luasM2: 100,
    status: "aktif",
    parameter: {
      ambangKering: 30,
      titikTengah: 45,
      ambangCukup: 60,
      maxDurationSec: 20,
      intervalSec: 300,
      fuzzy: {
        keringSec: 20,
        lembapSec: 5,
        basahSec: 0,
      },
      diperbaruiPada: nowUtc(),
    },
    dibuatPada: nowUtc(),
    diperbaruiPada: nowUtc(),
    dibuatOleh: admin.uid,
    diperbaruiOleh: admin.uid,
  });
  console.log("   ✓ Lahan: lh-demo-01");

  // 3. Buat perangkat (pengendali + sensor)
  console.log("\n3️⃣  Membuat perangkat...");

  const pengendaliKode = "gf-01";
  const token = generateToken(pengendaliKode);
  const tokenHash = hashToken(token);
  const tokenHint = token.slice(-4);

  // Pengendali
  await db.collection("devices").doc(pengendaliKode).set({
    kodePerangkat: pengendaliKode,
    nama: "ESP32 Lahan Demo",
    tipe: "pengendali",
    indukId: null,
    lahanId: "lh-demo-01",
    status: "aktif",
    mode: "otomatis",
    tokenHash,
    tokenHint,
    tokenDibuatPada: nowUtc(),
    tokenDiputarPada: null,
    statusTerakhir: {
      readAt: Timestamp.fromDate(new Date(Date.now() - 30000)), // 30 detik lalu
      receivedAt: Timestamp.fromDate(new Date(Date.now() - 25000)),
      moisturePct: 48,
      adcRaw: 2048,
      pumpState: "OFF",
      sensorFault: false,
      online: true,
      lastSeenAt: Timestamp.fromDate(new Date(Date.now() - 25000)),
      intervalSec: 300,
      flags: {
        kering: false,
        tandonRendah: false,
        hujan: false,
        sensorFault: false,
      },
      rssi: -68,
      seq: 1,
    },
    versiFirmware: "1.0.0",
    dibuatPada: nowUtc(),
    diperbaruiPada: nowUtc(),
    dibuatOleh: admin.uid,
  });
  console.log(`   ✓ Pengendali: ${pengendaliKode} (token: ${token.slice(0, 20)}...)`);

  // Sensor
  await db.collection("devices").doc("sen-01").set({
    kodePerangkat: "sen-01",
    nama: "Sensor Kelembapan 1",
    tipe: "sensor",
    indukId: pengendaliKode,
    lahanId: "lh-demo-01",
    status: "aktif",
    kalibrasi: {
      adcKering: 3500,
      adcBasah: 1500,
      diperbaruiPada: nowUtc(),
    },
    dibuatPada: nowUtc(),
    diperbaruiPada: nowUtc(),
    dibuatOleh: admin.uid,
  });
  console.log("   ✓ Sensor: sen-01");

  // Pompa
  await db.collection("devices").doc("pmp-01").set({
    kodePerangkat: "pmp-01",
    nama: "Pompa Utama",
    tipe: "pompa",
    indukId: pengendaliKode,
    lahanId: "lh-demo-01",
    status: "aktif",
    dibuatPada: nowUtc(),
    diperbaruiPada: nowUtc(),
    dibuatOleh: admin.uid,
  });
  console.log("   ✓ Pompa: pmp-01");

  // 4. Buat readings (telemetri)
  console.log("\n4️⃣  Membuat telemetri (readings)...");

  const now = Date.now();
  const readings = [
    {
      time: now - 30 * 60 * 1000, // 30 menit lalu
      moisture: 25,
      pumpState: "ON",
      label: "KERING",
    },
    {
      time: now - 24 * 60 * 1000, // 24 menit lalu
      moisture: 32,
      pumpState: "ON",
      label: "LEMBAP",
    },
    {
      time: now - 18 * 60 * 1000, // 18 menit lalu
      moisture: 48,
      pumpState: "OFF",
      label: "LEMBAP",
    },
    {
      time: now - 12 * 60 * 1000, // 12 menit lalu
      moisture: 55,
      pumpState: "OFF",
      label: "LEMBAP",
    },
    {
      time: now - 6 * 60 * 1000, // 6 menit lalu
      moisture: 62,
      pumpState: "OFF",
      label: "BASAH",
    },
    {
      time: now - 30 * 1000, // 30 detik lalu
      moisture: 48,
      pumpState: "OFF",
      label: "LEMBAP",
    },
  ];

  for (let i = 0; i < readings.length; i++) {
    const r = readings[i];
    const deviceReadAtTs = Timestamp.fromDate(new Date(r.time));
    const deviceReadAtStr = deviceReadAtTs.toDate().toISOString();
    const readingId = `${pengendaliKode}_${deviceReadAtStr.replace(/[^\dT]/g, "")}Z`;

    // Hitung fuzzy membership (simplified)
    const moisture = r.moisture;
    const amK = 30,
      amT = 45,
      amC = 60;

    let muKering = 0,
      muLembap = 0,
      muBasah = 0,
      rawSec = 0;

    if (moisture <= amK) {
      muKering = 1;
      rawSec = 20;
    } else if (moisture < amT) {
      muKering = (amT - moisture) / (amT - amK);
      muLembap = (moisture - amK) / (amT - amK);
      rawSec = 20 * muKering + 5 * muLembap;
    } else if (moisture <= amC) {
      muLembap = (amC - moisture) / (amC - amT);
      muBasah = (moisture - amT) / (amC - amT);
      rawSec = 5 * muLembap;
    } else {
      muBasah = 1;
      rawSec = 0;
    }

    const durationSec = Math.round(rawSec);

    await db.collection("readings").doc(readingId).set({
      perangkatId: pengendaliKode,
      lahanId: "lh-demo-01",
      deviceReadAt: deviceReadAtTs,
      readAt: deviceReadAtTs,
      receivedAt: Timestamp.fromDate(new Date(r.time + 2000)),
      seq: i + 1,
      moisturePct: r.moisture,
      adcRaw: Math.round(3500 - ((r.moisture / 100) * (3500 - 1500))),
      pumpState: r.pumpState,
      optional: null,
      fw: "1.0.0",
      rssi: -65 - Math.random() * 15,
      clockSkew: false,
      sensorFault: false,
      fuzzy: {
        muKering: Math.round(muKering * 1000) / 1000,
        muLembap: Math.round(muLembap * 1000) / 1000,
        muBasah: Math.round(muBasah * 1000) / 1000,
        label: r.label,
        rawSec: Math.round(rawSec * 100) / 100,
        durationSec,
      },
      commandId: null,
      expireAt: Timestamp.fromDate(new Date(now + 90 * 24 * 60 * 60 * 1000)),
    });
  }
  console.log(`   ✓ ${readings.length} telemetri dibuat`);

  // 5. Buat waterings (riwayat penyiraman)
  console.log("\n5️⃣  Membuat riwayat penyiraman...");

  const wateringEvents = [
    {
      startTime: now - 30 * 60 * 1000,
      endTime: now - 30 * 60 * 1000 + 15 * 1000,
      triggered: "otomatis",
      moistureBefore: 25,
      moistureAfter: 32,
    },
    {
      startTime: now - 12 * 60 * 1000,
      endTime: now - 12 * 60 * 1000 + 8 * 1000,
      triggered: "otomatis",
      moistureBefore: 55,
      moistureAfter: 62,
    },
  ];

  for (let i = 0; i < wateringEvents.length; i++) {
    const w = wateringEvents[i];
    const wId = `wtr-${Date.now()}-${i}`;

    await db.collection("waterings").doc(wId).set({
      lahanId: "lh-demo-01",
      perangkatId: pengendaliKode,
      commandId: null,
      pemicu: w.triggered,
      dimintaOleh: null,
      namaDimintaOleh: null,
      startedAt: Timestamp.fromDate(new Date(w.startTime)),
      endedAt: Timestamp.fromDate(new Date(w.endTime)),
      durationSec: Math.round((w.endTime - w.startTime) / 1000),
      moistureBeforePct: w.moistureBefore,
      moistureAfterPct: w.moistureAfter,
      status: "selesai",
      fuzzy: {
        keringSec: 20,
        lembapSec: 5,
        basahSec: 0,
      },
      dibuatPada: Timestamp.fromDate(new Date(w.endTime)),
    });
  }
  console.log(`   ✓ ${wateringEvents.length} riwayat penyiraman dibuat`);

  // 6. Info akses
  console.log("\n✅ Seed data demo selesai!\n");
  console.log("🔐 Data akses:");
  console.log(`   Lahan ID: lh-demo-01`);
  console.log(`   Pengendali: ${pengendaliKode}`);
  console.log(`   Token (SIMPAN INI): ${token}`);
  console.log(`\n💻 URL Dashboard: http://localhost:5173`);
  console.log(`   Login dengan: ${pengguna?.email || admin.email}`);
  console.log(`\n📡 Untuk kirim telemetri ESP32:`);
  console.log(`   POST http://localhost:3000/api/v1/telemetry`);
  console.log(`   Header: {"Authorization": "Bearer ${token}"}`);

  process.exit(0);
}

seedDemo().catch((err) => {
  console.error("❌ Error:", err.message);
  process.exit(1);
});
