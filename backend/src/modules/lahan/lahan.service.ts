import { getFirestore, type Query, type DocumentData } from "firebase-admin/firestore";
import { LahanResponse, LahanDocument } from "./lahan.types.js";

const db = getFirestore();

export class LahanService {
  /**
   * Ambil semua lahan (atau filter by status)
   */
  static async getAllLahan(status?: "aktif" | "nonaktif"): Promise<LahanResponse[]> {
    let query: Query<DocumentData> = db.collection("lahan") as Query<DocumentData>;

    if (status) {
      query = query.where("status", "==", status);
    }

    const snap = await query.get();
    return snap.docs.map((doc) => {
      const data = doc.data() as LahanDocument;
      return {
        id: doc.id,
        nama: data.nama,
        lokasi: data.lokasi,
        luasM2: data.luasM2,
        status: data.status,
        parameter: data.parameter,
      };
    });
  }

  /**
   * Ambil lahan by ID
   */
  static async getLabanById(lahanId: string): Promise<LahanResponse | null> {
    const doc = await db.collection("lahan").doc(lahanId).get();
    if (!doc.exists) return null;

    const data = doc.data() as LahanDocument;
    return {
      id: doc.id,
      nama: data.nama,
      lokasi: data.lokasi,
      luasM2: data.luasM2,
      status: data.status,
      parameter: data.parameter,
    };
  }

  /**
   * Buat lahan baru (admin only)
   */
  static async createLahan(
    lahanId: string,
    data: Omit<LahanDocument, "id" | "dibuatPada" | "diperbaruiPada" | "versiSkema">,
  ): Promise<LahanResponse> {
    const now = new Date();
    const lahanData: LahanDocument = {
      ...data,
      id: lahanId,
      dibuatPada: { toDate: () => now } as any, // Firestore Timestamp mock
      diperbaruiPada: { toDate: () => now } as any,
      versiSkema: 1,
    };

    await db.collection("lahan").doc(lahanId).set(lahanData);

    return {
      id: lahanId,
      nama: data.nama,
      lokasi: data.lokasi,
      luasM2: data.luasM2,
      status: data.status,
      parameter: data.parameter,
    };
  }
}
