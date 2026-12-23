import type { Types } from "mongoose";
import { AuditLog } from "../models";

interface AuditInput {
  action: string;
  entityId: string;
  organizationId?: Types.ObjectId | string | null;
  actorId?: string | null;
  details?: unknown;
}

// An audit-log failure must never break the main request
export async function logAudit(a: AuditInput) {
  try {
    await AuditLog.create({
      action: a.action,
      entityId: a.entityId,
      organizationId: a.organizationId ?? null,
      actorId: a.actorId ?? null,
      details: a.details ?? {},
    });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}
