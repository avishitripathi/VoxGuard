import type { Request, Response } from "express";
import { tenantScope } from "../middleware/tenant";
import { orgQuerySchema } from "../validators/callSchemas";
import { Call, Violation } from "../models";
import { POLICY_CATEGORIES, type PolicyCategory } from "../types";

const CATEGORY_LABELS: Record<PolicyCategory, string> = {
  privacy: "Privacy Protection",
  financial_misinformation: "Financial Misinformation",
  false_guarantees: "False Guarantees",
  unauthorized_actions: "Unauthorized Actions",
  transaction_accuracy: "Transaction Accuracy",
};

// Dismissed violations (admin said "false alarm") don't count toward dashboard numbers
const ACTIVE = { reviewStatus: { $ne: "dismissed" as const } };

// GET /api/dashboard/stats
// Clients see their own organization; super_admin sees the whole platform (or one org via ?organizationId=)
export async function getStats(req: Request, res: Response) {
  const { organizationId } = orgQuerySchema.parse(req.query);
  const scope = tenantScope(req, organizationId);
  const [totalCalls, statusAgg, criticalAgg, categoryAgg, recentViolations] = await Promise.all([
    Call.countDocuments(scope),

    Call.aggregate<{ _id: string; count: number }>([{ $match: scope }, { $group: { _id: "$status", count: { $sum: 1 } } }]),

    // Distinct (call, category) pairs: two evaluators flagging the same thing count once
    Violation.aggregate<{ n: number }>([
      { $match: { severity: "critical", ...ACTIVE, ...scope } },
      { $group: { _id: { organizationId: "$organizationId", callId: "$callId", category: "$category" } } },
      { $count: "n" },
    ]),

    Violation.aggregate<{ _id: PolicyCategory; count: number }>([
      { $match: { ...ACTIVE, ...scope } },
      { $group: { _id: { organizationId: "$organizationId", callId: "$callId", category: "$category" } } },
      { $group: { _id: "$_id.category", count: { $sum: 1 } } },
    ]),

    Violation.find({ ...ACTIVE, ...scope })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .select("organizationId callId policyName category severity confidenceScore evaluatorType reviewStatus createdAt")
      .lean(),
  ]);

  const byStatus = new Map(statusAgg.map((s) => [s._id, s.count]));
  const byCategoryMap = new Map(categoryAgg.map((c) => [c._id, c.count]));

  res.json({
    data: {
      totalCalls,
      safeCalls: byStatus.get("safe") ?? 0,
      callsWithViolations: byStatus.get("violation") ?? 0,
      needsReviewCalls: byStatus.get("needs_review") ?? 0,
      pendingCalls: byStatus.get("pending") ?? 0,
      criticalViolations: criticalAgg[0]?.n ?? 0,
      byCategory: POLICY_CATEGORIES.map((c) => ({
        label: CATEGORY_LABELS[c],
        count: byCategoryMap.get(c) ?? 0,
      })),
      recentViolations,
    },
  });
}