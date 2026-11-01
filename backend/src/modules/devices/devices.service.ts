import { getFirestore, type Query, type DocumentData } from "firebase-admin/firestore";
import { DeviceResponse, DeviceDocument } from "./devices.types.js";

const db = getFirestore();

export class DevicesService {
  /**
   * Ambil semua devices (dengan optional filter lahanId)
   */
  static async getAllDevices(lahanId?: string): Promise<DeviceResponse[]> {
    let query: Query<DocumentData> = db.collection("devices") as Query<DocumentData>;

    if (lahanId) {
      query = query.where("lahanId", "==", lahanId);
    }

    const snap = await query.get();
    return snap.docs.map((doc) => {
      const data = doc.data() as DeviceDocument;
      return {
        id: doc.id,
        nama: data.nama,
        tipe: data.tipe,
        lahanId: data.lahanId,
        status: data.status,
        statusTerakhir: data.statusTerakhir,
      };
    });
  }

  /**
   * Ambil device by ID
   */
  static async getDeviceById(deviceId: string): Promise<DeviceResponse | null> {
    const doc = await db.collection("devices").doc(deviceId).get();
    if (!doc.exists) return null;

    const data = doc.data() as DeviceDocument;
    return {
      id: doc.id,
      nama: data.nama,
      tipe: data.tipe,
      lahanId: data.lahanId,
      status: data.status,
      statusTerakhir: data.statusTerakhir,
    };
  }

  /**
   * Ambil devices by tipe (e.g., "sensor", "pompa")
   */
  static async getDevicesByTipe(
    tipe: "pengendali" | "sensor" | "pompa",
    lahanId?: string,
  ): Promise<DeviceResponse[]> {
    let query = db.collection("devices").where("tipe", "==", tipe);

    if (lahanId) {
      query = query.where("lahanId", "==", lahanId);
    }

    const snap = await query.get();
    return snap.docs.map((doc) => {
      const data = doc.data() as DeviceDocument;
      return {
        id: doc.id,
        nama: data.nama,
        tipe: data.tipe,
        lahanId: data.lahanId,
        status: data.status,
        statusTerakhir: data.statusTerakhir,
      };
    });
  }
}
