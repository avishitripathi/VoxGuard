import { Schema, model } from "mongoose";

export interface IAuditLog {
  action: string;     // e.g. "call.submitted", "violation.reviewed"
  entityId: string;   // callId, violation id or policy id
  details: unknown;   // free-form info about what happened
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    details: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AuditLog = model<IAuditLog>("AuditLog", auditLogSchema);