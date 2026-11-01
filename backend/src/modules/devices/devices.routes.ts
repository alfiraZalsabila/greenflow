import { Router } from "express";
import { DevicesController } from "./devices.controller.js";
import { requireAuth } from "@/middleware/auth.js";

const router = Router();

/**
 * GET /api/v1/devices
 * List devices (dengan optional filter lahanId, tipe)
 */
router.get("/", requireAuth, DevicesController.getAll);

/**
 * GET /api/v1/devices/:deviceId
 * Get device by ID
 */
router.get("/:deviceId", requireAuth, DevicesController.getById);

export default router;
