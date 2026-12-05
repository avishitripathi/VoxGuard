import type { Request, Response } from "express";
import { Call, Violation, AuditLog } from "../models";
import { AppError } from "../middleware/errorHandler";
import { escapeRegex } from "../utils/escapeRegex";
import {
  objectIdParamSchema,
  listViolationsQuerySchema,
  reviewBodySchema,
} from "../validators/violationSchemas";

// GET /api/violations?page=1&limit=20&severity=critical&category=privacy&reviewStatus=pending&search=...
export async function listViolations(req: Request, res: Response) {
  const { page, limit, search, severity, category, reviewStatus, evaluatorType, callId } =
    listViolationsQuerySchema.parse(req.query);

  const filter: Record<string, unknown> = {};
  if (severity) filter.severity = severity;
  if (category) filter.category = category;
  if (reviewStatus) filter.reviewStatus = reviewStatus;
  if (evaluatorType) filter.evaluatorType = evaluatorType;
  if (callId) filter.callId = callId;
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ callId: rx }, { policyName: rx }, { explanation: rx }];
  }

  const [violations, total] = await Promise.all([
    Violation.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Violation.countDocuments(filter),
  ]);

  res.json({
    data: violations,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

// GET /api/violations/:id
export async function getViolation(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const violation = await Violation.findById(id).lean();
  if (!violation) throw new AppError(404, "Violation not found");

  // Exactly one call, found by this violation's own callId
  const call = await Call.findOne({ callId: violation.callId })
    .select("callId customerId agentId status aiStatus createdAt")
    .lean();

  res.json({ data: { ...violation, call } });
}

// PATCH /api/violations/:id/review   body: { "reviewStatus": "reviewed" | "dismissed", "note"?: string }
export async function reviewViolation(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { reviewStatus, note } = reviewBodySchema.parse(req.body);

  const updated = await Violation.findByIdAndUpdate(
    id,
    { $set: { reviewStatus } },
    { new: true, runValidators: true }
  ).lean();
  if (!updated) throw new AppError(404, "Violation not found");

  try {
    await AuditLog.create({
      action: `violation.${reviewStatus}`,
      entityId: id,
      details: { callId: updated.callId, category: updated.category, reviewStatus, note },
    });
  } catch (err) {
    console.error("Audit log write failed:", err); // never fail the request over a log
  }

  res.json({ data: updated });
}