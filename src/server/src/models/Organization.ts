import { Schema, model } from "mongoose";
import { ORG_STATUSES, type OrgStatus } from "../types";

export interface IOrganization {
  name: string;
  contactEmail: string;
  status: OrgStatus;
  createdAt: Date;
  updatedAt: Date;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true },
    status: { type: String, enum: ORG_STATUSES, default: "active", index: true },
  },
  { timestamps: true }
);

// Organization names are unique, compared case-insensitively
organizationSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

export const Organization = model<IOrganization>("Organization", organizationSchema);
