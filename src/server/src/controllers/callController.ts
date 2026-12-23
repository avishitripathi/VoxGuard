import type { Request, Response } from "express";
import { Call, Organization } from "../models";
import { AppError } from "../middleware/errorHandler";
import { getAuth } from "../middleware/auth";
import { tenantScope, organizationForWrite } from "../middleware/tenant";
import { analyzeCall } from "../services/analysisService";
import { logAudit } from "../services/auditService";
import { escapeRegex } from "../utils/escapeRegex";
import {
  createCallSchema,
  listCallsQuerySchema,
  callIdParamSchema,
  orgQuerySchema,
  type CreateCallInput,
} from "../validators/callSchemas";
import { Types } from "mongoose";

type CallContent = Pick<CreateCallInput, "customerId" | "agentId" | "messages" | "toolEvents">;

// A canonical string of the parts of a call that matter, used to tell
// "same call submitted twice" apart from "different call reusing an ID"
function fingerprint(c: Partial<CallContent> & Pick<CallContent, "customerId" | "agentId" | "messages">) {
  return JSON.stringify([
    c.customerId,
    c.agentId,
    c.messages.map((m) => [m.role, m.content]),
    (c.toolEvents ?? []).map((t) => [t.name, t.status, t.details ?? ""]),
  ]);
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: number }).code === 11000;
}

// POST /api/calls
export async function createCall(req: Request, res: Response) {
  const auth = getAuth(req);
  const { organizationId: requestedOrg, ...input } = createCallSchema.parse(req.body);

  // Clients always submit into their own organization; super_admin must name one
  const organizationId = await organizationForWrite(req, requestedOrg);

  let duplicate = false;
  let callDbId;
  try {
    const call = await Call.create({ ...input, organizationId, status: "pending" });
    callDbId = call._id;
    await logAudit({
      action: "call.submitted",
      entityId: call.callId,
      organizationId,
      actorId: auth.userId,
      details: { customerId: call.customerId, agentId: call.agentId, messageCount: call.messages.length },
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;

    // Only looks inside the caller's own organization: another tenant's calls are invisible
    const existing = await Call.findOne({ organizationId, callId: input.callId }).lean();
    if (!existing || fingerprint(existing) !== fingerprint(input)) {
      throw new AppError(409, `Call ID "${input.callId}" already exists with different content`);
    }
    duplicate = true; // identical resubmission: no new record is created
    callDbId = existing._id;
  }

  // Analyze a new call, or retry one whose earlier analysis never completed.
  const analysis = await analyzeCall(callDbId);
  const data = await Call.findById(callDbId).lean();

  res.status(duplicate ? 200 : 201).json({ data, duplicate, analysis });
}

// GET /api/calls?page=1&limit=20&search=abc&status=pending[&organizationId=... (super_admin)]
export async function listCalls(req: Request, res: Response) {
  const { page, limit, search, status, organizationId } = listCallsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = { ...tenantScope(req, organizationId) };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ callId: rx }, { customerId: rx }, { agentId: rx }];
  }

  const [calls, total] = await Promise.all([
    Call.find(filter)
      .select("-messages -toolEvents") // keep the list light; details come from GET /:id
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Call.countDocuments(filter),
  ]);

  // Super admin sees calls from many organizations, so add each organization's name
  let data: unknown[] = calls;
  if (getAuth(req).role === "super_admin" && calls.length > 0) {
    const ids = [
  ...new Set(
    calls
      .map((c) => c.organizationId)
      .filter((id) => id && Types.ObjectId.isValid(String(id)))
      .map(String)
  ),
];

const orgs = await Organization.find({ _id: { $in: ids } })
  .select("name")
  .lean();
    const names = new Map(orgs.map((o) => [String(o._id), o.name]));
    data = calls.map((c) => ({ ...c, organizationName: names.get(String(c.organizationId)) ?? "Unknown" }));
  }

  res.json({
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// GET /api/calls/:id  (id = callId, which is unique per organization)
export async function getCall(req: Request, res: Response) {
  const { id } = callIdParamSchema.parse(req.params);
  const { organizationId } = orgQuerySchema.parse(req.query);

  // Scoped query: a client can only ever match calls of their own organization
  const matches = await Call.find({ ...tenantScope(req, organizationId), callId: id }).limit(2).lean();
  if (matches.length === 0) throw new AppError(404, `Call "${id}" not found`);
  if (matches.length > 1) {
    // Only possible for super_admin: the same callId exists in several organizations
    throw new AppError(400, `Call ID "${id}" exists in several organizations. Add organizationId to choose one.`);
  }
  res.json({ data: matches[0] });
}
