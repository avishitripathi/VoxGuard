import type { Request, Response } from "express";
import { Types } from "mongoose";
import { Call, Invitation, Organization, User, Violation } from "../models";
import { AppError } from "../middleware/errorHandler";
import { getAuth } from "../middleware/auth";
import { createInvitation } from "../services/invitationService";
import { logAudit } from "../services/auditService";
import { escapeRegex } from "../utils/escapeRegex";
import { objectIdParamSchema } from "../validators/violationSchemas";
import {
  adminInvitationSchema,
  createOrganizationSchema,
  listOrganizationsQuerySchema,
  setUserActiveSchema,
  updateOrganizationSchema,
} from "../validators/authSchemas";

const isDuplicateKeyError = (err: unknown) =>
  typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;

// All handlers here are mounted behind requireRole("super_admin").

// GET /api/admin/organizations
export async function listOrganizations(req: Request, res: Response) {
  const { page, limit, search, status } = listOrganizationsQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (search) filter.name = new RegExp(escapeRegex(search), "i");

  const [orgs, total] = await Promise.all([
    Organization.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Organization.countDocuments(filter),
  ]);

  const ids = orgs.map((o) => o._id);
  const [callCounts, userCounts] = await Promise.all([
    Call.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { organizationId: { $in: ids } } }, { $group: { _id: "$organizationId", n: { $sum: 1 } } }]),
    User.aggregate<{ _id: Types.ObjectId; n: number }>([{ $match: { organizationId: { $in: ids } } }, { $group: { _id: "$organizationId", n: { $sum: 1 } } }]),
  ]);
  const calls = new Map(callCounts.map((c) => [String(c._id), c.n]));
  const users = new Map(userCounts.map((c) => [String(c._id), c.n]));

  res.json({
    data: orgs.map((o) => ({ ...o, callCount: calls.get(String(o._id)) ?? 0, userCount: users.get(String(o._id)) ?? 0 })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// POST /api/admin/organizations  -> creates the org AND an invitation for its first Client Admin
export async function createOrganization(req: Request, res: Response) {
  const { name, contactEmail, adminEmail } = createOrganizationSchema.parse(req.body);
  const actor = getAuth(req);

  let org;
  try {
    org = await Organization.create({ name, contactEmail });
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new AppError(409, "An organization with this name already exists");
    throw err;
  }

  let invitation;
  try {
    invitation = await createInvitation({ organizationId: org._id, email: adminEmail, role: "client_admin", invitedBy: actor.userId });
  } catch (err) {
    await Organization.deleteOne({ _id: org._id }); // do not leave an organization nobody can join
    throw err;
  }

  await logAudit({ action: "organization.created", entityId: String(org._id), organizationId: org._id, actorId: actor.userId, details: { name, adminEmail } });
  res.status(201).json({ data: { organization: org, invitation } });
}

// GET /api/admin/organizations/:id
export async function getOrganization(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const org = await Organization.findById(id).lean();
  if (!org) throw new AppError(404, "Organization not found");

  const [users, pendingInvitations, callsByStatus, violationCount] = await Promise.all([
    User.find({ organizationId: id }).select("name email role isActive createdAt").sort({ createdAt: 1 }).lean(),
    Invitation.find({ organizationId: id, acceptedAt: null, expiresAt: { $gt: new Date() } }).select("email role expiresAt createdAt").lean(),
    Call.aggregate<{ _id: string; n: number }>([{ $match: { organizationId: org._id } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Violation.countDocuments({ organizationId: id, reviewStatus: { $ne: "dismissed" } }),
  ]);

  const byStatus = new Map(callsByStatus.map((c) => [c._id, c.n]));
  const totalCalls = callsByStatus.reduce((sum, c) => sum + c.n, 0);
  res.json({
    data: {
      organization: org,
      users,
      pendingInvitations,
      stats: {
        totalCalls,
        safeCalls: byStatus.get("safe") ?? 0,
        callsWithViolations: byStatus.get("violation") ?? 0,
        needsReviewCalls: byStatus.get("needs_review") ?? 0,
        violations: violationCount,
      },
    },
  });
}

// PATCH /api/admin/organizations/:id
export async function updateOrganization(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const changes = updateOrganizationSchema.parse(req.body);
  let org;
  try {
    org = await Organization.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean();
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new AppError(409, "An organization with this name already exists");
    throw err;
  }
  if (!org) throw new AppError(404, "Organization not found");
  await logAudit({ action: "organization.updated", entityId: id, organizationId: org._id, actorId: getAuth(req).userId, details: changes });
  res.json({ data: org });
}

// POST /api/admin/invitations  (invite anyone into any organization)
export async function createAdminInvitation(req: Request, res: Response) {
  const { organizationId, email, role } = adminInvitationSchema.parse(req.body);
  const org = await Organization.findById(organizationId).select("status").lean();
  if (!org) throw new AppError(404, "Organization not found");
  if (org.status !== "active") throw new AppError(400, "Organization is inactive");

  const invitation = await createInvitation({ organizationId: org._id, email, role, invitedBy: getAuth(req).userId });
  await logAudit({ action: "invitation.created", entityId: invitation.id, organizationId: org._id, actorId: getAuth(req).userId, details: { email, role } });
  res.status(201).json({ data: invitation });
}

// PATCH /api/admin/users/:id   body: { isActive }  (activate / deactivate a client account)
export async function setUserActive(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { isActive } = setUserActiveSchema.parse(req.body);
  const actor = getAuth(req);

  const user = await User.findById(id);
  if (!user) throw new AppError(404, "User not found");
  if (user.role === "super_admin") throw new AppError(403, "Super admin accounts cannot be changed here");

  user.isActive = isActive;
  if (!isActive) user.tokenVersion += 1; // invalidate existing sessions immediately
  await user.save();

  await logAudit({ action: isActive ? "user.activated" : "user.deactivated", entityId: id, organizationId: user.organizationId, actorId: actor.userId });
  res.json({ data: { id, isActive } });
}

// GET /api/admin/overview  (platform-wide numbers for the super admin dashboard)
export async function overview(_req: Request, res: Response) {
  const [orgTotal, orgActive, userTotal, perOrg] = await Promise.all([
    Organization.countDocuments(),
    Organization.countDocuments({ status: "active" }),
    User.countDocuments({ role: { $ne: "super_admin" } }),
    Call.aggregate<{ _id: Types.ObjectId; calls: number; flagged: number }>([
      { $group: { _id: "$organizationId", calls: { $sum: 1 }, flagged: { $sum: { $cond: [{ $eq: ["$status", "violation"] }, 1, 0] } } } },
      { $sort: { calls: -1 } },
      { $limit: 5 },
    ]),
  ]);
  const orgs = await Organization.find({ _id: { $in: perOrg.map((p) => p._id) } }).select("name").lean();
  const names = new Map(orgs.map((o) => [String(o._id), o.name]));
  res.json({
    data: {
      organizations: { total: orgTotal, active: orgActive, inactive: orgTotal - orgActive },
      users: userTotal,
      topOrganizations: perOrg.map((p) => ({ organizationId: String(p._id), name: names.get(String(p._id)) ?? "Unknown", calls: p.calls, flagged: p.flagged })),
    },
  });
}
