import { Request, Response } from "express";
import { DevicesService } from "./devices.service.js";
import { AppError } from "@/lib/errors.js";

export class DevicesController {
  /**
   * GET /api/v1/devices
   * Ambil semua devices (dengan optional filter lahanId)
   */
  static async getAll(req: Request, res: Response) {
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
  }

  /**
   * GET /api/v1/devices/:deviceId
   * Ambil device by ID
   */
  static async getById(req: Request, res: Response) {
    const { deviceId } = req.params;
    const deviceIdStr = typeof deviceId === "string" ? deviceId : "";
    const device = await DevicesService.getDeviceById(deviceIdStr);

    if (!device) {
      throw AppError.notFound("Perangkat tidak ditemukan");
    }

    res.json(device);
  }
}
