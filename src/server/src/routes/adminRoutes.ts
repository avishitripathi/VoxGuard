import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  createAdminInvitation,
  createOrganization,
  getOrganization,
  listOrganizations,
  overview,
  setUserActive,
  updateOrganization,
} from "../controllers/adminController";

const router = Router();

// Everything under /api/admin is for the platform owner only
router.use(requireAuth, requireRole("super_admin"));

router.get("/overview", asyncHandler(overview));
router.get("/organizations", asyncHandler(listOrganizations));
router.post("/organizations", asyncHandler(createOrganization));
router.get("/organizations/:id", asyncHandler(getOrganization));
router.patch("/organizations/:id", asyncHandler(updateOrganization));
router.post("/invitations", asyncHandler(createAdminInvitation));
router.patch("/users/:id", asyncHandler(setUserActive));

export default router;
