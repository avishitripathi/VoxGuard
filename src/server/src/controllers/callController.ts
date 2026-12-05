import { analyzeCall } from "../services/analysisService";
import type { Request, Response } from "express";
import { Call, AuditLog } from "../models";
import { AppError } from "../middleware/errorHandler";
import {
  createCallSchema,
  listCallsQuerySchema,
  callIdParamSchema,
  type CreateCallInput,
} from "../validators/callSchemas";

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

// An audit-log failure must never break the main request
async function logAudit(action: string, entityId: string, details: unknown) {
  try {
    await AuditLog.create({ action, entityId, details });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// POST /api/calls

export async function createCall(req: Request, res: Response) {
  const input = createCallSchema.parse(req.body);

  let duplicate = false;
  try {
    const call = await Call.create({ ...input, status: "pending" });
    await logAudit("call.submitted", call.callId, {
      customerId: call.customerId,
      agentId: call.agentId,
      messageCount: call.messages.length,
    });
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;

    const existing = await Call.findOne({ callId: input.callId }).lean();
    if (!existing || fingerprint(existing) !== fingerprint(input)) {
      throw new AppError(409, `Call ID "${input.callId}" already exists with different content`);
    }
    duplicate = true; // identical resubmission: no new record is created
  }

  // Analyze a new call, or retry one whose earlier analysis never completed.
  // For an already-analyzed duplicate this is skipped.
  const analysis = await analyzeCall(input.callId);
  const data = await Call.findOne({ callId: input.callId }).lean();

  res.status(duplicate ? 200 : 201).json({ data, duplicate, analysis });
}


// GET /api/calls?page=1&limit=20&search=abc&status=pending
export async function listCalls(req: Request, res: Response) {
  const { page, limit, search, status } = listCallsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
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

  res.json({
    data: calls,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// GET /api/calls/:id  (id = callId)
export async function getCall(req: Request, res: Response) {
  const { id } = callIdParamSchema.parse(req.params);
  const call = await Call.findOne({ callId: id }).lean();
  if (!call) throw new AppError(404, `Call "${id}" not found`);
  res.json({ data: call });
}