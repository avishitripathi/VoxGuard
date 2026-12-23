import { Schema, model, type Types } from "mongoose";
import { INVITABLE_ROLES, type InvitableRole } from "../types";

export interface IInvitation {
  email: string;
  organizationId: Types.ObjectId;
  role: InvitableRole;
  tokenHash: string; // SHA-256 of the token; the raw token is shown once and never stored
  expiresAt: Date;
  acceptedAt: Date | null;
  invitedBy: Types.ObjectId;
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    role: { type: String, enum: INVITABLE_ROLES, required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date, default: null },
    invitedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Invitation = model<IInvitation>("Invitation", invitationSchema);
