import { z } from "zod";
import { objectId, optionalObjectId } from "./common";
import { SEVERITIES, REVIEW_STATUSES, EVALUATOR_TYPES, POLICY_CATEGORIES } from "../types";

export const objectIdParamSchema = z.object({
  id: objectId,
});

export const listViolationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  severity: z.enum(SEVERITIES).optional(),
  category: z.enum(POLICY_CATEGORIES).optional(),
  reviewStatus: z.enum(REVIEW_STATUSES).optional(),
  evaluatorType: z.enum(EVALUATOR_TYPES).optional(),
  organizationId: optionalObjectId,
  callId: z
    .string()
    .trim()
    .max(64)
    .regex(/^[A-Za-z0-9._-]+$/, "Invalid call ID")
    .optional(),
});

// Admins can only resolve a violation. "pending" and "needs_manual_review" are system-set.
export const reviewBodySchema = z
  .object({
    reviewStatus: z.enum(["reviewed", "dismissed"]),
    note: z.string().trim().max(500).optional(),
  })
  .strict();