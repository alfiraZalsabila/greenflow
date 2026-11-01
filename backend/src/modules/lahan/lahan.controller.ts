import { Request, Response } from "express";
import { LahanService } from "./lahan.service.js";
import { AppError } from "@/lib/errors.js";

export class LahanController {
  /**
   * GET /api/v1/lahan
   * Ambil semua lahan (dengan optional filter status)
   */
  static async getAll(req: Request, res: Response) {
    try {
      const { status } = req.query;
      const statusValue = typeof status === "string" ? status : undefined;
      const lahanList = await LahanService.getAllLahan(
        statusValue as "aktif" | "nonaktif" | undefined,
      );

      res.json({
        lahan: lahanList,
      });
    } catch (err) {
      throw err;
    }
  }

  /**
   * GET /api/v1/lahan/:lahanId
   * Ambil lahan by ID
   */
  static async getById(req: Request, res: Response) {
    try {
      const { lahanId } = req.params;
      const lahanIdStr = typeof lahanId === "string" ? lahanId : "";
      const lahan = await LahanService.getLabanById(lahanIdStr);

      if (!lahan) {
        throw AppError.notFound("Lahan tidak ditemukan");
      }

      res.json(lahan);
    } catch (err) {
      throw err;
    }
  }
}
