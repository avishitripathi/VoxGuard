import type { Types } from "mongoose";
import { Call, Policy, Violation } from "../models";
import { logAudit } from "./auditService";
import type { IPolicy } from "../models/Policy";
import { SEVERITIES, type AiStatus, type CallStatus, type EvaluatorType, type PolicyCategory, type Severity } from "../types";
import { runRules } from "./ruleEngine";
import { evaluateWithGemini } from "./geminiEvaluator";

// Findings below this confidence are saved but sent to a human
export const REVIEW_THRESHOLD = 0.6;

export interface AnalysisResult {
  status: CallStatus;
  aiStatus: AiStatus;
  violationCount: number;
  skipped?: boolean;
  aiError?: string;
  error?: string;
}

interface Candidate {
  category: PolicyCategory;
  severity: Severity;
  explanation: string;
  evidence: string[];
  confidenceScore: number;
  evaluatorType: EvaluatorType;
}

// "safe" requires: Gemini completed, no violations from either evaluator,
// and Gemini was reasonably confident the call is clean.
export function decideStatus(input: {
  violationConfidences: number[];
  aiCompleted: boolean;
  aiSafeConfidence: number | null;
}): CallStatus {
  if (input.violationConfidences.some((c) => c >= REVIEW_THRESHOLD)) return "violation";
  if (!input.aiCompleted) return "needs_review"; // guarantee 2: never "safe" when unevaluated
  if (input.violationConfidences.length > 0) return "needs_review"; // only low-confidence findings
  if (input.aiSafeConfidence === null || input.aiSafeConfidence < REVIEW_THRESHOLD) return "needs_review";
  return "safe";
}

const higherSeverity = (a: Severity, b: Severity): Severity =>
  SEVERITIES.indexOf(a) >= SEVERITIES.indexOf(b) ? a : b;

async function saveViolation(organizationId: Types.ObjectId, callId: string, policy: IPolicy, c: Candidate) {
  const needsReview = c.confidenceScore < REVIEW_THRESHOLD;
  const fields = {
    organizationId, // tenant of the call: violations can never leak across organizations
    callId,
    policyName: policy.name,
    category: c.category,
    severity: c.severity,
    explanation: needsReview
      ? `${c.explanation} Low confidence, so it was flagged for manual review.`
      : c.explanation,
    evidence: c.evidence,
    confidenceScore: c.confidenceScore,
    evaluatorType: c.evaluatorType, // guarantee 7
    reviewStatus: needsReview ? ("needs_manual_review" as const) : ("pending" as const),
  };
  // Upserts skip some schema checks, so validate explicitly first (guarantee 3)
  await new Violation(fields).validate();
  // $setOnInsert: create if missing, never overwrite an admin's review
  await Violation.updateOne(
    { organizationId, callId, category: c.category, evaluatorType: c.evaluatorType },
    { $setOnInsert: fields },
    { upsert: true }
  );
}

// Takes the call's database _id (callId is only unique per organization).
// Never throws. Unexpected failures leave the call as it was (never "safe").
export async function analyzeCall(callDbId: Types.ObjectId | string): Promise<AnalysisResult> {
  let callId = String(callDbId);
  try {
    const call = await Call.findById(callDbId).lean();
    if (!call) throw new Error(`Call ${callId} not found`);
    callId = call.callId;
    if (call.aiStatus === "completed") {
      return { status: call.status, aiStatus: "completed", violationCount: 0, skipped: true };
    }

    const policies = await Policy.find({ enabled: true }).lean();
    if (policies.length === 0) {
      return { status: call.status, aiStatus: call.aiStatus ?? "pending", violationCount: 0, error: "No enabled policies: call not evaluated" };
    }
    const byCategory = new Map<PolicyCategory, IPolicy>(policies.map((p) => [p.category, p]));

    // 1) Rule engine
    const candidates: Candidate[] = runRules(call)
      .filter((f) => byCategory.has(f.category))
      .map((f) => ({
        category: f.category,
        severity: byCategory.get(f.category)!.severity,
        explanation: f.explanation,
        evidence: f.evidence,
        confidenceScore: f.confidenceScore,
        evaluatorType: "rule_engine" as const,
      }));

    // 2) Gemini (any failure => aiStatus "failed", the call can never become "safe")
    let aiStatus: AiStatus = "completed";
    let aiError: string | undefined;
    let aiSafeConfidence: number | null = null;
    try {
      const evals = await evaluateWithGemini(call, policies);
      for (const e of evals) {
        if (!e.violationDetected) {
          aiSafeConfidence = e.confidenceScore;
          continue;
        }
        const category = e.category!;
        candidates.push({
          category,
          // Gemini may raise severity but can't go below the policy's own severity
          severity: higherSeverity(e.severity, byCategory.get(category)!.severity),
          explanation: e.explanation,
          evidence: e.evidence,
          confidenceScore: e.confidenceScore,
          evaluatorType: "gemini",
        });
      }
    } catch (err) {
      aiStatus = "failed";
      aiError = (err instanceof Error ? err.message : "Gemini evaluation failed").slice(0, 300);
      console.warn(`Gemini evaluation failed for ${callId}: ${aiError}`);
    }

    // 3) Save violations (critical ones too: they are ordinary persisted documents, guarantee 6)
    for (const c of candidates) {
      await saveViolation(call.organizationId, callId, byCategory.get(c.category)!, c);
    }

    // 4) Decide and update the call. The aiStatus filter stops a finished analysis being overwritten.
    const status = decideStatus({
      violationConfidences: candidates.map((c) => c.confidenceScore),
      aiCompleted: aiStatus === "completed",
      aiSafeConfidence,
    });
    await Call.updateOne({ _id: call._id, aiStatus: { $ne: "completed" } }, { $set: { status, aiStatus } });

    await logAudit({
      action: "call.analyzed",
      entityId: callId,
      organizationId: call.organizationId,
      details: {
        status,
        aiStatus,
        aiError,
        violations: candidates.map((c) => ({
          category: c.category,
          evaluator: c.evaluatorType,
          confidence: c.confidenceScore,
        })),
      },
    });

    return { status, aiStatus, violationCount: candidates.length, aiError };
  } catch (err) {
    console.error(`Analysis failed for ${callId}:`, err);
    return {
      status: "pending",
      aiStatus: "pending",
      violationCount: 0,
      error: err instanceof Error ? err.message : "Analysis failed",
    };
  }
}