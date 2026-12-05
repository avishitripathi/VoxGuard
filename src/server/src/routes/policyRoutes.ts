import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { listPolicies, updatePolicy } from "../controllers/policyController";

const router = Router();

router.get("/", asyncHandler(listPolicies));
router.patch("/:id", asyncHandler(updatePolicy));

export default router;