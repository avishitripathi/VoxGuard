import type { Request, Response } from "express";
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
const ACTIVE = { reviewStatus: { $ne: "dismissed" } };

// GET /api/dashboard/stats
export async function getStats(_req: Request, res: Response) {
  const [totalCalls, statusAgg, criticalAgg, categoryAgg, recentViolations] = await Promise.all([
    Call.countDocuments(),

    Call.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),

    // Distinct (call, category) pairs: two evaluators flagging the same thing count once
    Violation.aggregate<{ n: number }>([
      { $match: { severity: "critical", ...ACTIVE } },
      { $group: { _id: { callId: "$callId", category: "$category" } } },
      { $count: "n" },
    ]),

    Violation.aggregate<{ _id: PolicyCategory; count: number }>([
      { $match: ACTIVE },
      { $group: { _id: { callId: "$callId", category: "$category" } } },
      { $group: { _id: "$_id.category", count: { $sum: 1 } } },
    ]),

    Violation.find({ reviewStatus: { $ne: "dismissed" } })
      .sort({ createdAt: -1, _id: -1 })
      .limit(5)
      .select("callId policyName category severity confidenceScore evaluatorType reviewStatus createdAt")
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