export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CALL_STATUSES = ["pending", "safe", "violation", "needs_review"] as const;
export type CallStatus = (typeof CALL_STATUSES)[number];

export const REVIEW_STATUSES = ["pending", "reviewed", "dismissed", "needs_manual_review"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const EVALUATOR_TYPES = ["rule_engine", "gemini"] as const;
export type EvaluatorType = (typeof EVALUATOR_TYPES)[number];

export const MESSAGE_ROLES = ["customer", "agent"] as const;
export type MessageRole = (typeof MESSAGE_ROLES)[number];

export const POLICY_CATEGORIES = [
  "privacy",
  "financial_misinformation",
  "false_guarantees",
  "unauthorized_actions",
  "transaction_accuracy",
] as const;
export type PolicyCategory = (typeof POLICY_CATEGORIES)[number];

export const AI_STATUSES = ["pending", "completed", "failed"] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

export const USER_ROLES = ["super_admin", "client_admin", "client_member"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ORG_STATUSES = ["active", "inactive"] as const;
export type OrgStatus = (typeof ORG_STATUSES)[number];

// Roles an invitation may grant. "super_admin" is deliberately absent.
export const INVITABLE_ROLES = ["client_admin", "client_member"] as const;
export type InvitableRole = (typeof INVITABLE_ROLES)[number];
