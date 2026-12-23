import type { Request, Response } from "express";
import { Policy } from "../models";
import { getAuth } from "../middleware/auth";
import { logAudit } from "../services/auditService";
import { AppError } from "../middleware/errorHandler";
import { objectIdParamSchema } from "../validators/violationSchemas";
import { updatePolicyBodySchema } from "../validators/policySchemas";

// GET /api/policies
export async function listPolicies(_req: Request, res: Response) {
  const policies = await Policy.find().sort({ name: 1 }).lean();
  res.json({ data: policies });
}

// PATCH /api/policies/:id   body: { "enabled": boolean }
export async function updatePolicy(req: Request, res: Response) {
  const { id } = objectIdParamSchema.parse(req.params);
  const { enabled } = updatePolicyBodySchema.parse(req.body);

  const updated = await Policy.findByIdAndUpdate(id, { $set: { enabled } }, { new: true }).lean();
  if (!updated) throw new AppError(404, "Policy not found");

  await logAudit({
    action: enabled ? "policy.enabled" : "policy.disabled",
    entityId: id,
    actorId: getAuth(req).userId,
    details: { name: updated.name, category: updated.category, enabled },
  });

  res.json({ data: updated });
}