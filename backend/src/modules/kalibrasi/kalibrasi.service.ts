import { getFirestore } from "firebase-admin/firestore";
import { KalibrasiResponse, KalibrasiDocument } from "./kalibrasi.types.js";

const db = getFirestore();

export class KalibrasiService {
  /**
   * Ambil kalibrasi by device ID
   */
  static async getKalibrasiByDeviceId(deviceId: string): Promise<KalibrasiResponse | null> {
    const doc = await db.collection("kalibrasi").doc(deviceId).get();
    if (!doc.exists) return null;

    const data = doc.data() as KalibrasiDocument;
    return {
      id: doc.id,
      deviceId: data.deviceId,
      lahanId: data.lahanId,
      adcKering: data.adcKering,
      adcBasah: data.adcBasah,
      diperbaruiPada: data.diperbaruiPada.toDate().toISOString(),
      diperbaruiOleh: data.diperbaruiOleh,
    };
  }

  /**
   * Get all kalibrasi for a lahan
   */
  static async getKalibrasiByLahanId(lahanId: string): Promise<KalibrasiResponse[]> {
    const snap = await db.collection("kalibrasi").where("lahanId", "==", lahanId).get();
    return snap.docs.map((doc) => {
      const data = doc.data() as KalibrasiDocument;
      return {
        id: doc.id,
        deviceId: data.deviceId,
        lahanId: data.lahanId,
        adcKering: data.adcKering,
        adcBasah: data.adcBasah,
        diperbaruiPada: data.diperbaruiPada.toDate().toISOString(),
        diperbaruiOleh: data.diperbaruiOleh,
      };
    });
  }

  /**
   * Create kalibrasi for a device
   */
  static async createKalibrasi(
    deviceId: string,
    data: Omit<KalibrasiDocument, "id" | "dibuatPada" | "diperbaruiPada" | "versiSkema" | "diperbaruiOleh">,
    diperbaruiOleh: string,
  ): Promise<KalibrasiResponse> {
    const now = new Date();
    const kalibrasiData: KalibrasiDocument = {
      ...data,
      id: deviceId,
      diperbaruiOleh,
      dibuatPada: { toDate: () => now } as any,
      diperbaruiPada: { toDate: () => now } as any,
      versiSkema: 1,
    };

    await db.collection("kalibrasi").doc(deviceId).set(kalibrasiData);

    return {
      id: deviceId,
      deviceId: data.deviceId,
      lahanId: data.lahanId,
      adcKering: data.adcKering,
      adcBasah: data.adcBasah,
      diperbaruiPada: now.toISOString(),
      diperbaruiOleh,
    };
  }

  /**
   * Update kalibrasi for a device (admin only)
   */
  static async updateKalibrasi(
    deviceId: string,
    data: Partial<Omit<KalibrasiDocument, "id" | "deviceId" | "lahanId" | "dibuatPada" | "versiSkema">>,
    diperbaruiOleh: string,
  ): Promise<KalibrasiResponse> {
    const doc = await db.collection("kalibrasi").doc(deviceId).get();
    if (!doc.exists) {
      throw new Error("Kalibrasi tidak ditemukan");
    }

    const now = new Date();
    const updateData = {
      ...data,
      diperbaruiPada: { toDate: () => now } as any,
      diperbaruiOleh,
    };

    await db.collection("kalibrasi").doc(deviceId).update(updateData);

    const updated = await db.collection("kalibrasi").doc(deviceId).get();
    const kalibrasiData = updated.data() as KalibrasiDocument;

    return {
      id: updated.id,
      deviceId: kalibrasiData.deviceId,
      lahanId: kalibrasiData.lahanId,
      adcKering: kalibrasiData.adcKering,
      adcBasah: kalibrasiData.adcBasah,
      diperbaruiPada: kalibrasiData.diperbaruiPada.toDate().toISOString(),
      diperbaruiOleh: kalibrasiData.diperbaruiOleh,
    };
  }

  /**
   * Reset kalibrasi to default values
   */
  static async resetKalibrasi(
    deviceId: string,
    diperbaruiOleh: string,
  ): Promise<KalibrasiResponse> {
    const doc = await db.collection("kalibrasi").doc(deviceId).get();
    if (!doc.exists) {
      throw new Error("Kalibrasi tidak ditemukan");
    }

    const data = doc.data() as KalibrasiDocument;
    const now = new Date();

    // Reset to default values
    const defaultADCKering = 800;
    const defaultADCBasah = 400;

    await db.collection("kalibrasi").doc(deviceId).update({
      adcKering: defaultADCKering,
      adcBasah: defaultADCBasah,
      diperbaruiPada: { toDate: () => now } as any,
      diperbaruiOleh,
    });

    const updated = await db.collection("kalibrasi").doc(deviceId).get();
    const kalibrasiData = updated.data() as KalibrasiDocument;

    return {
      id: updated.id,
      deviceId: kalibrasiData.deviceId,
      lahanId: kalibrasiData.lahanId,
      adcKering: kalibrasiData.adcKering,
      adcBasah: kalibrasiData.adcBasah,
      diperbaruiPada: kalibrasiData.diperbaruiPada.toDate().toISOString(),
      diperbaruiOleh: kalibrasiData.diperbaruiOleh,
    };
  }
}
