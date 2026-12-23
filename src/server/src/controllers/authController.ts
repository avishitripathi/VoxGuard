import type { Request, Response } from "express";
import { Invitation, Organization, User } from "../models";
import { AppError } from "../middleware/errorHandler";
import { getAuth } from "../middleware/auth";
import {
  clearSession,
  getDummyHash,
  hashPassword,
  hashToken,
  issueSession,
  verifyPassword,
} from "../services/authService";
import { logAudit } from "../services/auditService";
import {
  changePasswordSchema,
  invitationTokenParamSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../validators/authSchemas";

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const GENERIC_LOGIN_ERROR = "Invalid email or password";

const isDuplicateKeyError = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

// Shape returned to the browser. Never includes passwordHash, tokenVersion or lock fields.
async function publicUser(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError(401, "Authentication required");
  const org = user.organizationId
    ? await Organization.findById(user.organizationId).select("name status").lean()
    : null;
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    organization: org ? { id: String(org._id), name: org.name, status: org.status } : null,
  };
}

// POST /api/auth/login
export async function login(req: Request, res: Response) {
  const { email, password, rememberMe } = loginSchema.parse(req.body);

  const user = await User.findOne({ email }).select("+passwordHash");
  const locked = !!user?.lockUntil && user.lockUntil > new Date();

  // ALWAYS run bcrypt (against a dummy hash if the user is unknown) so response time
  // does not reveal whether an email is registered
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));

  if (locked) throw new AppError(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);

  if (!user || !passwordOk) {
    if (user) {
      const updated = await User.findOneAndUpdate({ _id: user._id }, { $inc: { failedLoginCount: 1 } }, { new: true });
      if (updated && updated.failedLoginCount >= MAX_FAILED_LOGINS) {
        await User.updateOne(
          { _id: user._id },
          { $set: { failedLoginCount: 0, lockUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) } }
        );
      }
    }
    throw new AppError(401, GENERIC_LOGIN_ERROR);
  }

  // Correct password, but the account (or its organization) is switched off.
  // Same generic message: do not reveal account state.
  if (!user.isActive) throw new AppError(401, GENERIC_LOGIN_ERROR);
  if (user.organizationId) {
    const org = await Organization.findById(user.organizationId).select("status").lean();
    if (!org || org.status !== "active") throw new AppError(401, GENERIC_LOGIN_ERROR);
  }

  await User.updateOne({ _id: user._id }, { $set: { failedLoginCount: 0, lockUntil: null } });
  issueSession(res, user, rememberMe);
  await logAudit({ action: "auth.login", entityId: String(user._id), organizationId: user.organizationId, actorId: String(user._id) });

  res.json({ data: await publicUser(String(user._id)) });
}

// GET /api/auth/invitations/:token  (public: lets the signup page pre-fill the form)
export async function getInvitation(req: Request, res: Response) {
  const { token } = invitationTokenParamSchema.parse(req.params);
  const inv = await Invitation.findOne({ tokenHash: hashToken(token), acceptedAt: null, expiresAt: { $gt: new Date() } }).lean();
  const org = inv ? await Organization.findById(inv.organizationId).select("name status").lean() : null;
  // Invalid, expired, used and revoked all look identical to the caller
  if (!inv || !org || org.status !== "active") throw new AppError(404, "This invitation is invalid or has expired");
  res.json({ data: { email: inv.email, role: inv.role, organizationName: org.name, expiresAt: inv.expiresAt } });
}

// POST /api/auth/register  (invitation required: there is no open signup)
export async function register(req: Request, res: Response) {
  const { token, name, password } = registerSchema.parse(req.body);
  const now = new Date();

  // Atomically CLAIM the invitation first, so two simultaneous requests cannot both use it
  const inv = await Invitation.findOneAndUpdate(
    { tokenHash: hashToken(token), acceptedAt: null, expiresAt: { $gt: now } },
    { $set: { acceptedAt: now } }
  ).lean();
  if (!inv) throw new AppError(400, "This invitation is invalid or has expired");

  const release = () => Invitation.updateOne({ _id: inv._id }, { $set: { acceptedAt: null } });

  const org = await Organization.findById(inv.organizationId).select("status").lean();
  if (!org || org.status !== "active") {
    await release();
    throw new AppError(400, "This invitation is invalid or has expired");
  }

  let user;
  try {
    user = await User.create({
      name,
      email: inv.email, // from the invitation, not from the request
      passwordHash: await hashPassword(password),
      role: inv.role, // from the invitation: users can never choose their own role
      organizationId: inv.organizationId,
    });
  } catch (err) {
    await release(); // let the invitee retry
    if (isDuplicateKeyError(err)) throw new AppError(409, "An account with this email already exists");
    throw err;
  }

  issueSession(res, user, false);
  await logAudit({
    action: "auth.registered",
    entityId: String(user._id),
    organizationId: user.organizationId,
    actorId: String(user._id),
    details: { role: user.role, invitationId: String(inv._id) },
  });
  res.status(201).json({ data: await publicUser(String(user._id)) });
}

// POST /api/auth/logout  (works even if the session already expired)
export async function logout(_req: Request, res: Response) {
  clearSession(res);
  res.json({ data: { loggedOut: true } });
}

// GET /api/auth/me
export async function me(req: Request, res: Response) {
  res.json({ data: await publicUser(getAuth(req).userId) });
}

// PATCH /api/auth/me
export async function updateMe(req: Request, res: Response) {
  const auth = getAuth(req);
  const { name } = updateProfileSchema.parse(req.body);
  await User.updateOne({ _id: auth.userId }, { $set: { name } });
  res.json({ data: await publicUser(auth.userId) });
}

// POST /api/auth/change-password
export async function changePassword(req: Request, res: Response) {
  const auth = getAuth(req);
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);

  const user = await User.findById(auth.userId).select("+passwordHash");
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, "Current password is incorrect");
  }

  user.passwordHash = await hashPassword(newPassword);
  user.tokenVersion += 1; // signs out every other device that holds an old token
  await user.save();

  issueSession(res, user, false); // keep THIS browser signed in with a fresh token
  await logAudit({ action: "auth.password_changed", entityId: String(user._id), organizationId: user.organizationId, actorId: String(user._id) });
  res.json({ data: { changed: true } });
}
