import type { CallStatus, PolicyCategory, ReviewStatus } from "../types";

export const CATEGORY_LABELS: Record<PolicyCategory, string> = {
  privacy: "Privacy Protection",
  financial_misinformation: "Financial Misinformation",
  false_guarantees: "False Guarantees",
  unauthorized_actions: "Unauthorized Actions",
  transaction_accuracy: "Transaction Accuracy",
};

export const CALL_STATUS_LABELS: Record<CallStatus, string> = {
  pending: "Pending",
  safe: "Safe",
  violation: "Violation",
  needs_review: "Needs review",
};

export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "Pending review",
  reviewed: "Reviewed",
  dismissed: "Dismissed",
  needs_manual_review: "Manual review",
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export const pct = (n: number) => `${Math.round(n * 100)}%`;