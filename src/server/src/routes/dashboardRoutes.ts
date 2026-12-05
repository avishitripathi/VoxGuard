import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { getStats } from "../controllers/dashboardController";

const router = Router();

router.get("/stats", asyncHandler(getStats));

export default router;