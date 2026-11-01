import { Request, Response } from "express";
import { WateringsService } from "./waterings.service.js";
import { AppError } from "@/lib/errors.js";

export class WateringsController {
  /**
   * GET /api/v1/waterings
   * List waterings per lahan with pagination
   */
  static async getWaterings(req: Request, res: Response) {
    const { lahanId, limit = 20, offset = 0 } = req.query;
    const lahanIdStr = typeof lahanId === "string" ? lahanId : undefined;

    if (!lahanIdStr) {
      throw AppError.badRequest([{ field: "lahanId", issue: "lahanId is required" }]);
    }

    const { waterings, total } = await WateringsService.getWateringsByLahan(
      lahanIdStr,
      Math.min(Number(limit) || 20, 100), // max 100
      Number(offset) || 0,
    );

    res.json({
      waterings,
      total,
      limit: Math.min(Number(limit) || 20, 100),
      offset: Number(offset) || 0,
    });
  }

  /**
   * POST /api/v1/waterings/trigger
   * Manual pump control (trigger watering)
   */
  static async triggerWatering(req: Request, res: Response) {
    const { lahanId, durationSec } = req.body;

    if (!lahanId || typeof lahanId !== "string") {
      throw AppError.badRequest([{ field: "lahanId", issue: "lahanId is required and must be a string" }]);
    }

    if (!durationSec || typeof durationSec !== "number" || durationSec <= 0 || durationSec > 3600) {
      throw AppError.badRequest([
        { field: "durationSec", issue: "durationSec is required, must be a number between 1 and 3600" },
      ]);
    }

    const userId = req.user?.id;
    if (!userId) {
      throw AppError.unauthorized();
    }

    const watering = await WateringsService.triggerManualWatering(
      lahanId,
      durationSec,
      userId,
      req.user?.nama || "Unknown",
    );

    res.status(201).json(watering);
  }

  /**
   * GET /api/v1/waterings/stats/:lahanId
   * Get watering statistics for a lahan
   */
  static async getWateringStats(req: Request, res: Response) {
    const { lahanId } = req.params;
    const lahanIdStr = typeof lahanId === "string" ? lahanId : "";

    if (!lahanIdStr) {
      throw AppError.badRequest([{ field: "lahanId", issue: "lahanId is required" }]);
    }

    const stats = await WateringsService.getWateringStats(lahanIdStr);

    res.json(stats);
  }
}
