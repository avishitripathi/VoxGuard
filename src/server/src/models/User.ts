import { Schema, model, type Types } from "mongoose";
import { USER_ROLES, type UserRole } from "../types";

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  // null only for super_admin (platform owner, belongs to no organization)
  organizationId: Types.ObjectId | null;
  isActive: boolean;
  // Incremented on logout / deactivation / password change: invalidates every issued token
  tokenVersion: number;
  failedLoginCount: number;
  lockUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false }, // never returned by default
    role: { type: String, enum: USER_ROLES, required: true },
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
      index: true,
    },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    failedLoginCount: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

// Tenant users must belong to an organization; super_admin must not
userSchema.pre("validate", function () {
  const hasOrg = this.organizationId != null;
  if (this.role === "super_admin" && hasOrg) this.invalidate("organizationId", "super_admin cannot belong to an organization");
  if (this.role !== "super_admin" && !hasOrg) this.invalidate("organizationId", "Client users must belong to an organization");
});

export const User = model<IUser>("User", userSchema);
