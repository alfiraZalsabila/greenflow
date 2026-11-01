import { getFirestore, Query, DocumentData, Timestamp } from "firebase-admin/firestore";
import { WateringResponse, WateringDocument } from "./waterings.types.js";

const db = getFirestore();

interface WateringStatsResponse {
  totalWaterings: number;
  totalDurationSec: number;
  averageDurationSec: number;
  manualWaterings: number;
  automaticWaterings: number;
  successfulWaterings: number;
  failedWaterings: number;
  averageMoistureChange: number;
}

export class WateringsService {
  /**
   * Ambil semua waterings per lahan dengan pagination
   */
  static async getWateringsByLahan(
    lahanId: string,
    limit: number = 20,
    offset: number = 0
  ): Promise<{ waterings: WateringResponse[]; total: number }> {
    let query: Query<DocumentData> = db
      .collection("waterings")
      .where("lahanId", "==", lahanId) as Query<DocumentData>;

    query = query.orderBy("startedAt", "desc");

    // Get total count
    const countSnap = await query.count().get();
    const total = countSnap.data().count;

    // Get paginated results
    const snap = await query.limit(limit).offset(offset).get();

    const waterings: WateringResponse[] = snap.docs.map((doc) => {
      const data = doc.data() as WateringDocument;
      return {
        id: doc.id,
        lahanId: data.lahanId,
        perangkatId: data.perangkatId,
        pemicu: data.pemicu,
        dimintaOleh: data.dimintaOleh,
        namaDimintaOleh: data.namaDimintaOleh,
        startedAt: data.startedAt?.toDate?.().toISOString() || "",
        endedAt: data.endedAt?.toDate?.().toISOString() || "",
        durationSec: data.durationSec,
        moistureBeforePct: data.moistureBeforePct,
        moistureAfterPct: data.moistureAfterPct,
        status: data.status,
      };
    });

    return { waterings, total };
  }

  /**
   * Ambil waterings per perangkat
   */
  static async getWateringsByDevice(
    perangkatId: string,
    limit: number = 20
  ): Promise<WateringResponse[]> {
    const snap = await db
      .collection("waterings")
      .where("perangkatId", "==", perangkatId)
      .orderBy("startedAt", "desc")
      .limit(limit)
      .get();

    return snap.docs.map((doc) => {
      const data = doc.data() as WateringDocument;
      return {
        id: doc.id,
        lahanId: data.lahanId,
        perangkatId: data.perangkatId,
        pemicu: data.pemicu,
        dimintaOleh: data.dimintaOleh,
        namaDimintaOleh: data.namaDimintaOleh,
        startedAt: data.startedAt?.toDate?.().toISOString() || "",
        endedAt: data.endedAt?.toDate?.().toISOString() || "",
        durationSec: data.durationSec,
        moistureBeforePct: data.moistureBeforePct,
        moistureAfterPct: data.moistureAfterPct,
        status: data.status,
      };
    });
  }

  /**
   * Trigger manual watering for a lahan
   */
  static async triggerManualWatering(
    lahanId: string,
    durationSec: number,
    userId: string,
    userName: string
  ): Promise<WateringResponse> {
    const now = new Date();
    const endTime = new Date(now.getTime() + durationSec * 1000);

    const newWatering: WateringDocument = {
      lahanId,
      perangkatId: "", // Will be filled by device
      pemicu: "manual",
      dimintaOleh: userId,
      namaDimintaOleh: userName,
      startedAt: Timestamp.now(),
      endedAt: Timestamp.fromDate(endTime),
      durationSec,
      moistureBeforePct: 0,
      moistureAfterPct: 0,
      status: "sedang_berjalan",
      dibuatPada: Timestamp.now(),
    };

    const docRef = await db.collection("waterings").add(newWatering);
    const doc = await docRef.get();
    const data = doc.data() as WateringDocument;

    return {
      id: doc.id,
      lahanId: data.lahanId,
      perangkatId: data.perangkatId,
      pemicu: data.pemicu,
      dimintaOleh: data.dimintaOleh,
      namaDimintaOleh: data.namaDimintaOleh,
      startedAt: data.startedAt?.toDate?.().toISOString() || "",
      endedAt: data.endedAt?.toDate?.().toISOString() || "",
      durationSec: data.durationSec,
      moistureBeforePct: data.moistureBeforePct,
      moistureAfterPct: data.moistureAfterPct,
      status: data.status,
    };
  }

  /**
   * Get watering statistics for a lahan
   */
  static async getWateringStats(lahanId: string): Promise<WateringStatsResponse> {
    const snap = await db
      .collection("waterings")
      .where("lahanId", "==", lahanId)
      .orderBy("startedAt", "desc")
      .limit(100)
      .get();

    const waterings = snap.docs.map((doc) => doc.data() as WateringDocument);

    const totalWaterings = waterings.length;
    const totalDurationSec = waterings.reduce((sum, w) => sum + (w.durationSec || 0), 0);
    const averageDurationSec = totalWaterings > 0 ? totalDurationSec / totalWaterings : 0;
    const manualWaterings = waterings.filter((w) => w.pemicu === "manual").length;
    const automaticWaterings = waterings.filter((w) => w.pemicu === "otomatis").length;
    const successfulWaterings = waterings.filter((w) => w.status === "selesai").length;
    const failedWaterings = waterings.filter((w) => w.status === "gagal").length;

    const moistureChanges = waterings
      .filter((w) => w.moistureAfterPct !== undefined && w.moistureBeforePct !== undefined)
      .map((w) => w.moistureAfterPct - w.moistureBeforePct);

    const averageMoistureChange =
      moistureChanges.length > 0 ? moistureChanges.reduce((sum, c) => sum + c, 0) / moistureChanges.length : 0;

    return {
      totalWaterings,
      totalDurationSec,
      averageDurationSec: Math.round(averageDurationSec),
      manualWaterings,
      automaticWaterings,
      successfulWaterings,
      failedWaterings,
      averageMoistureChange: Math.round(averageMoistureChange * 100) / 100,
    };
  }
}
