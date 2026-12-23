import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireRole } from "../middleware/auth";
import { listPolicies, updatePolicy } from "../controllers/policyController";

const router = Router();

// Policies are global. Everyone signed in can read them; only the platform owner can change them.
router.get("/", asyncHandler(listPolicies));
router.patch("/:id", requireRole("super_admin"), asyncHandler(updatePolicy));

export default router;
