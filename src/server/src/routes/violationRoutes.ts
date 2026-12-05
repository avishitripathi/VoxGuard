import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { listViolations, getViolation, reviewViolation } from "../controllers/violationController";

const router = Router();

router.get("/", asyncHandler(listViolations));
router.get("/:id", asyncHandler(getViolation));
router.patch("/:id/review", asyncHandler(reviewViolation));

export default router;