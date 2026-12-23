import { Router } from "express";
import { asyncHandler } from "../middleware/asyncHandler";
import { requireAuth } from "../middleware/auth";
import { changePassword, getInvitation, login, logout, me, register, updateMe } from "../controllers/authController";

const router = Router();

// Public
router.post("/login", asyncHandler(login));
router.post("/register", asyncHandler(register));
router.get("/invitations/:token", asyncHandler(getInvitation));
router.post("/logout", asyncHandler(logout));

// Signed-in users
router.get("/me", requireAuth, asyncHandler(me));
router.patch("/me", requireAuth, asyncHandler(updateMe));
router.post("/change-password", requireAuth, asyncHandler(changePassword));

export default router;
