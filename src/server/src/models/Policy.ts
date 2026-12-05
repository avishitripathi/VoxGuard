import { Schema, model } from "mongoose";
import { SEVERITIES, POLICY_CATEGORIES, type Severity, type PolicyCategory } from "../types";

export interface IPolicy {
  name: string;
  description: string;
  category: PolicyCategory;
  severity: Severity;
  enabled: boolean;
}

const policySchema = new Schema<IPolicy>({
  name: { type: String, required: true, unique: true, trim: true },
  description: { type: String, required: true, trim: true },
  category: { type: String, enum: POLICY_CATEGORIES, required: true, unique: true },
  severity: { type: String, enum: SEVERITIES, required: true },
  enabled: { type: Boolean, default: true },
});

export const Policy = model<IPolicy>("Policy", policySchema);