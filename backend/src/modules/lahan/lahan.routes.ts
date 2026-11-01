import { Router } from "express";
import { LahanController } from "./lahan.controller.js";
import { requireAuth } from "@/middleware/auth.js";

const router = Router();

/**
 * GET /api/v1/lahan
 * List all lahan (public to authenticated users)
 */
router.get("/", requireAuth, LahanController.getAll);

/**
 * GET /api/v1/lahan/:lahanId
 * Get lahan by ID
 */
router.get("/:lahanId", requireAuth, LahanController.getById);

export default router;
