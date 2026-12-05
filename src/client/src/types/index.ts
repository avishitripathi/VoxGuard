export type Severity = "low" | "medium" | "high" | "critical";
export type ReviewStatus = "pending" | "reviewed" | "dismissed" | "needs_manual_review";
export type CallStatus = "pending" | "safe" | "violation" | "needs_review";
export type AiStatus = "pending" | "completed" | "failed";
export type EvaluatorType = "rule_engine" | "gemini";
export type PolicyCategory =
  | "privacy"
  | "financial_misinformation"
  | "false_guarantees"
  | "unauthorized_actions"
  | "transaction_accuracy";

export interface Message {
  role: "customer" | "agent";
  content: string;
}

export interface ToolEvent {
  name: string;
  status: string;
  details?: string;
}

export interface Call {
  _id: string;
  callId: string;
  customerId: string;
  agentId: string;
  status: CallStatus;
  aiStatus?: AiStatus; // older calls (before Phase 6) may not have it
  createdAt: string;
  messages?: Message[]; // only on GET /calls/:id
  toolEvents?: ToolEvent[]; // only on GET /calls/:id
}

export interface Violation {
  _id: string;
  callId: string;
  policyName: string;
  category: PolicyCategory;
  severity: Severity;
  explanation: string;
  evidence: string[];
  confidenceScore: number;
  evaluatorType: EvaluatorType;
  reviewStatus: ReviewStatus;
  createdAt: string;
}

export interface Policy {
  _id: string;
  name: string;
  description: string;
  category: PolicyCategory;
  severity: Severity;
  enabled: boolean;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: PaginationInfo;
}

export interface CategoryCount {
  label: string;
  count: number;
}

export interface DashboardStats {
  totalCalls: number;
  safeCalls: number;
  callsWithViolations: number;
  needsReviewCalls: number;
  pendingCalls: number;
  criticalViolations: number;
  byCategory: CategoryCount[];
  recentViolations: Omit<Violation, "explanation" | "evidence">[];
}

export interface AnalysisSummary {
  status: CallStatus;
  aiStatus: AiStatus;
  violationCount: number;
  aiError?: string;
  error?: string;
}