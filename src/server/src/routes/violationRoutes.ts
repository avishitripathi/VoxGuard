import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireRole } from "../middleware/auth";
import { listViolations, getViolation, reviewViolation } from "../controllers/violationController";

const router = Router();

router.get("/", asyncHandler(listViolations));
router.get("/:id", asyncHandler(getViolation));
// Members are read-only; admins resolve violations
router.patch("/:id/review", requireRole("super_admin", "client_admin"), asyncHandler(reviewViolation));

export default router;