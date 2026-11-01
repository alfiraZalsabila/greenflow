import { getFirestore } from "firebase-admin/firestore";
import {
  LaporanOverview,
  LaporanWatering,
  LaporanWateringReport,
  LaporanMoistureTrend,
  LaporanMoistureTrendReport,
} from "./laporan.types.js";
import { ReadingDocument } from "../readings/readings.types.js";
import { WateringDocument } from "../waterings/waterings.types.js";

const db = getFirestore();

export class LaporanService {
  /**
   * Get overview report for a lahan within date range
   */
  static async getOverviewReport(
    lahanId: string,
    from: Date,
    to: Date,
  ): Promise<LaporanOverview> {
    // Get all waterings in the period
    const wateringsSnap = await db
      .collection("waterings")
      .where("lahanId", "==", lahanId)
      .where("dibuatPada", ">=", from)
      .where("dibuatPada", "<=", to)
      .get();

    const waterings = wateringsSnap.docs.map((doc) => doc.data() as WateringDocument);

    // Get all readings in the period
    const readingsSnap = await db
      .collection("readings")
      .where("lahanId", "==", lahanId)
      .where("readAt", ">=", from)
      .where("readAt", "<=", to)
      .get();

    const readings = readingsSnap.docs.map((doc) => doc.data() as ReadingDocument);

    // Calculate stats
    const totalWaterings = waterings.filter((w) => w.status === "selesai").length;
    const totalAutomatic = waterings.filter((w) => w.status === "selesai" && w.pemicu === "otomatis").length;
    const totalManual = waterings.filter((w) => w.status === "selesai" && w.pemicu === "manual").length;

    const completedWaterings = waterings.filter((w) => w.status === "selesai");
    const avgDurationSec =
      completedWaterings.length > 0
        ? completedWaterings.reduce((sum, w) => sum + w.durationSec, 0) / completedWaterings.length
        : 0;

    // Estimate water used (assuming 5L/min pump rate)
    const totalWaterUsedEstimate = completedWaterings.reduce((sum, w) => sum + (w.durationSec / 60) * 5, 0);

    // Moisture stats
    const moistureValues = readings.map((r) => r.moisturePct);
    const moistureStats =
      moistureValues.length > 0
        ? {
            min: Math.min(...moistureValues),
            max: Math.max(...moistureValues),
            avg: moistureValues.reduce((sum, v) => sum + v, 0) / moistureValues.length,
          }
        : { min: 0, max: 0, avg: 0 };

    // System efficiency: percentage of successful waterings
    const systemEfficiency =
      waterings.length > 0
        ? (completedWaterings.length / waterings.length) * 100
        : 0;

    return {
      lahanId,
      period: { from: from.toISOString(), to: to.toISOString() },
      totalWaterings,
      totalAutomatic,
      totalManual,
      avgDurationSec: Math.round(avgDurationSec * 100) / 100,
      totalWaterUsedEstimate: Math.round(totalWaterUsedEstimate * 100) / 100,
      moistureStats: {
        min: Math.round(moistureStats.min * 100) / 100,
        max: Math.round(moistureStats.max * 100) / 100,
        avg: Math.round(moistureStats.avg * 100) / 100,
      },
      systemEfficiency: Math.round(systemEfficiency * 100) / 100,
    };
  }

  /**
   * Get watering report for a lahan within date range
   */
  static async getWateringReport(
    lahanId: string,
    from: Date,
    to: Date,
  ): Promise<LaporanWateringReport> {
    const wateringsSnap = await db
      .collection("waterings")
      .where("lahanId", "==", lahanId)
      .where("dibuatPada", ">=", from)
      .where("dibuatPada", "<=", to)
      .orderBy("dibuatPada", "desc")
      .get();

    const waterings: LaporanWatering[] = wateringsSnap.docs
      .map((doc) => {
        const data = doc.data() as WateringDocument;
        if (data.status !== "selesai") return null;

        const efficiency =
          data.moistureAfterPct > data.moistureBeforePct
            ? ((data.moistureAfterPct - data.moistureBeforePct) / (100 - data.moistureBeforePct)) * 100
            : 0;

        return {
          id: doc.id,
          date: data.startedAt.toDate().toISOString(),
          type: data.pemicu,
          durationSec: data.durationSec,
          moistureBefore: data.moistureBeforePct,
          moistureAfter: data.moistureAfterPct,
          efficiency: Math.round(efficiency * 100) / 100,
        };
      })
      .filter((w): w is LaporanWatering => w !== null);

    return {
      lahanId,
      period: { from: from.toISOString(), to: to.toISOString() },
      waterings,
    };
  }

  /**
   * Get moisture trend report for a lahan within date range
   */
  static async getMoistureTrendReport(
    lahanId: string,
    from: Date,
    to: Date,
  ): Promise<LaporanMoistureTrendReport> {
    // Get all readings
    const readingsSnap = await db
      .collection("readings")
      .where("lahanId", "==", lahanId)
      .where("readAt", ">=", from)
      .where("readAt", "<=", to)
      .orderBy("readAt", "asc")
      .get();

    // Get all waterings
    const wateringsSnap = await db
      .collection("waterings")
      .where("lahanId", "==", lahanId)
      .where("dibuatPada", ">=", from)
      .where("dibuatPada", "<=", to)
      .get();

    const readings = readingsSnap.docs.map((doc) => doc.data() as ReadingDocument);
    const waterings = wateringsSnap.docs
      .map((doc) => doc.data() as WateringDocument)
      .filter((w) => w.status === "selesai");

    // Create trend data
    const data: LaporanMoistureTrend[] = readings.map((reading) => {
      const readTime = reading.readAt.toDate();

      // Check if there was a watering event at this time (within 5 minutes)
      const wateringEvent = waterings.find((w) => {
        const waterTime = w.startedAt.toDate();
        const timeDiff = Math.abs(readTime.getTime() - waterTime.getTime());
        return timeDiff < 5 * 60 * 1000; // 5 minutes
      });

      return {
        timestamp: readTime.toISOString(),
        moisture: Math.round(reading.moisturePct * 100) / 100,
        isWateringEvent: !!wateringEvent,
        wateringType: wateringEvent?.pemicu,
      };
    });

    return {
      lahanId,
      period: { from: from.toISOString(), to: to.toISOString() },
      data,
    };
  }
}
