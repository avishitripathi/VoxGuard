import { Schema, model, type Types } from "mongoose";

export interface IAuditLog {
  action: string;     // e.g. "call.submitted", "violation.reviewed"
  entityId: string;   // callId, violation id or policy id
  organizationId?: Types.ObjectId | null; // tenant the action belongs to, if any
  actorId?: Types.ObjectId | null; // user who performed it
  details: unknown;   // free-form info about what happened
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, default: null, index: true },
    actorId: { type: Schema.Types.ObjectId, default: null },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = model<IAuditLog>("AuditLog", auditLogSchema);