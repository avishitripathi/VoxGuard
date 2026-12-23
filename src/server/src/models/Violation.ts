import { Schema, model, type Types } from "mongoose";
import {
  SEVERITIES,
  REVIEW_STATUSES,
  EVALUATOR_TYPES,
  POLICY_CATEGORIES,
  type Severity,
  type ReviewStatus,
  type EvaluatorType,
  type PolicyCategory,
} from "../types";

export interface IViolation {
  organizationId: Types.ObjectId; // copied from the call; used for tenant filtering
  callId: string;
  policyName: string;
  category: PolicyCategory;
  severity: Severity;
  explanation: string;
  evidence: string[];
  confidenceScore: number; // 0 to 1
  evaluatorType: EvaluatorType;
  reviewStatus: ReviewStatus;
  createdAt: Date;
}

const violationSchema = new Schema<IViolation>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, index: true },
    callId: { type: String, required: true, index: true },
    policyName: { type: String, required: true, trim: true },
    category: { type: String, enum: POLICY_CATEGORIES, required: true, index: true },
    severity: { type: String, enum: SEVERITIES, required: true, index: true },
    explanation: { type: String, required: true, trim: true },
    // Guarantee 3: no violation can be saved without transcript evidence
    evidence: {
      type: [String],
      validate: {
        validator: (v: string[]) => v.length > 0 && v.every((e) => e.trim().length > 0),
        message: "A violation must include at least one non-empty evidence quote",
      },
    },
    confidenceScore: { type: Number, required: true, min: 0, max: 1 },
    // Guarantee 7: every result records whether the rule engine or Gemini produced it
    evaluatorType: { type: String, enum: EVALUATOR_TYPES, required: true },
    reviewStatus: { type: String, enum: REVIEW_STATUSES, default: "pending", index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// One violation per call + category + evaluator. Makes re-analysis idempotent.
violationSchema.index({ organizationId: 1, callId: 1, category: 1, evaluatorType: 1 }, { unique: true });
export const Violation = model<IViolation>("Violation", violationSchema);