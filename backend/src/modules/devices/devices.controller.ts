import { Request, Response } from "express";
import { DevicesService } from "./devices.service.js";
import { AppError } from "@/lib/errors.js";

export class DevicesController {
  /**
   * GET /api/v1/devices
   * Ambil semua devices (dengan optional filter lahanId)
   */
  static async getAll(req: Request, res: Response) {
    try {
      const { lahanId, tipe } = req.query;
      const lahanIdStr = typeof lahanId === "string" ? lahanId : undefined;
      const tipeStr = typeof tipe === "string" ? tipe : undefined;

      let devices;
      if (tipeStr) {
        devices = await DevicesService.getDevicesByTipe(
          tipeStr as "pengendali" | "sensor" | "pompa",
          lahanIdStr,
        );
      } else {
        devices = await DevicesService.getAllDevices(lahanIdStr);
      }

      res.json({
        devices,
      });
    } catch (err) {
      throw err;
    }
  }

  /**
   * GET /api/v1/devices/:deviceId
   * Ambil device by ID
   */
  static async getById(req: Request, res: Response) {
    try {
      const { deviceId } = req.params;
      const device = await DevicesService.getDeviceById(deviceId);

      if (!device) {
        throw AppError.notFound("Perangkat tidak ditemukan");
      }

      res.json(device);
    } catch (err) {
      throw err;
    }
  }
}
