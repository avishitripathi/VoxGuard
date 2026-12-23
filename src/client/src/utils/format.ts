import type { CallStatus, PolicyCategory, ReviewStatus, UserRole } from "../types";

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
export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Admin",
  client_admin: "Client Admin",
  client_member: "Client Member",
};

// Links to a call. The organization id lets a super admin open the right call when two
// organizations use the same call ID. (Clients may only ever pass their own.)
export const callLink = (callId: string, organizationId?: string) =>
  `/calls/${encodeURIComponent(callId)}${organizationId ? `?org=${organizationId}` : ""}`;
