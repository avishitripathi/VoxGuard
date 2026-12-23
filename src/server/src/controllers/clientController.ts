import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Invitation, Organization, User } from "../models";
import { AppError } from "../middleware/errorHandler";
import { getAuth } from "../middleware/auth";
import { createInvitation } from "../services/invitationService";
import { logAudit } from "../services/auditService";
import { objectIdParamSchema } from "../validators/violationSchemas";
import { setUserActiveSchema, teamInvitationSchema, updateClientOrganizationSchema } from "../validators/authSchemas";

// The organization is ALWAYS taken from the signed-in user, never from the request.
function myOrgId(req: Request): string {
  const auth = getAuth(req);
  if (!auth.organizationId) throw new AppError(403, "Account is not linked to an organization");
  return auth.organizationId;
}

const isDuplicateKeyError = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

// GET /api/client/organization   (any member of the organization)
export async function getMyOrganization(req: Request, res: Response) {
  const org = await Organization.findById(myOrgId(req)).lean();
  if (!org) throw new AppError(404, "Organization not found");
  res.json({ data: org });
}

// PATCH /api/client/organization   (client_admin only)
export async function updateMyOrganization(req: Request, res: Response) {
  const changes = updateClientOrganizationSchema.parse(req.body);
  let org;
  try {
    org = await Organization.findByIdAndUpdate(myOrgId(req), { $set: changes }, { new: true, runValidators: true }).lean();
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new AppError(409, "An organization with this name already exists");
    throw err;
  }
  if (!org) throw new AppError(404, "Organization not found");
  await logAudit({ action: "organization.updated", entityId: String(org._id), organizationId: org._id, actorId: getAuth(req).userId, details: changes });
  res.json({ data: org });
}

// GET /api/client/team   (client_admin only)
export async function getTeam(req: Request, res: Response) {
  const orgId = myOrgId(req);
  const [users, invitations] = await Promise.all([
    User.find({ organizationId: orgId }).select("name email role isActive createdAt").sort({ createdAt: 1 }).lean(),
    Invitation.find({ organizationId: orgId, acceptedAt: null, expiresAt: { $gt: new Date() } }).select("email role expiresAt createdAt").sort({ createdAt: -1 }).lean(),
  ]);
  res.json({ data: { users, invitations } });
}

// POST /api/client/team/invitations   (client_admin only)
export async function inviteTeamMember(req: Request, res: Response) {
  const { email, role } = teamInvitationSchema.parse(req.body);
  const auth = getAuth(req);
  const orgId = myOrgId(req);
  const invitation = await createInvitation({ organizationId: new Types.ObjectId(orgId), email, role, invitedBy: auth.userId });
  await logAudit({ action: "invitation.created", entityId: invitation.id, organizationId: orgId, actorId: auth.userId, details: { email, role } });
  res.status(201).json({ data: invitation });
}

// DELETE /api/client/team/invitations/:id   (revoke a pending invitation)
export async function revokeInvitation(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const orgId = myOrgId(req);
  const result = await Invitation.deleteOne({ _id: id, organizationId: orgId, acceptedAt: null });
  if (result.deletedCount === 0) throw new AppError(404, "Invitation not found");
  await logAudit({ action: "invitation.revoked", entityId: id, organizationId: orgId, actorId: getAuth(req).userId });
  res.json({ data: { revoked: true } });
}

// PATCH /api/client/team/users/:id   body: { isActive }
export async function setTeamMemberActive(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { isActive } = setUserActiveSchema.parse(req.body);
  const auth = getAuth(req);
  if (id === auth.userId) throw new AppError(400, "You cannot change your own account status");

  // Scoped lookup: a user of another organization is simply "not found"
  const user = await User.findOne({ _id: id, organizationId: myOrgId(req) });
  if (!user) throw new AppError(404, "User not found");

  user.isActive = isActive;
  if (!isActive) user.tokenVersion += 1;
  await user.save();

  await logAudit({ action: isActive ? "user.activated" : "user.deactivated", entityId: id, organizationId: user.organizationId, actorId: auth.userId });
  res.json({ data: { id, isActive } });
}
