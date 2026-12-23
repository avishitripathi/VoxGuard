import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  getMyOrganization,
  getTeam,
  inviteTeamMember,
  revokeInvitation,
  setTeamMemberActive,
  updateMyOrganization,
} from "../controllers/clientController";

const router = Router();

// Organization-level endpoints: tenant users only (super_admin has /api/admin)
router.use(requireAuth, requireRole("client_admin", "client_member"));

router.get("/organization", asyncHandler(getMyOrganization));

// Management: client_admin only
router.patch("/organization", requireRole("client_admin"), asyncHandler(updateMyOrganization));
router.get("/team", requireRole("client_admin"), asyncHandler(getTeam));
router.post("/team/invitations", requireRole("client_admin"), asyncHandler(inviteTeamMember));
router.delete("/team/invitations/:id", requireRole("client_admin"), asyncHandler(revokeInvitation));
router.patch("/team/users/:id", requireRole("client_admin"), asyncHandler(setTeamMemberActive));

export default router;
