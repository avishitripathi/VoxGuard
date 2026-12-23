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
  organizationId: string;
  organizationName?: string; // only present for super_admin listings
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
  organizationId: string;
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

// ---------- authentication & tenants ----------

export type UserRole = "super_admin" | "client_admin" | "client_member";
export type OrgStatus = "active" | "inactive";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: { id: string; name: string; status: OrgStatus } | null;
}

export interface Organization {
  _id: string;
  name: string;
  contactEmail: string;
  status: OrgStatus;
  createdAt: string;
  updatedAt: string;
  callCount?: number;
  userCount?: number;
}

export interface TeamUser {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface PendingInvitation {
  _id: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  createdAt: string;
}

export interface InviteResult {
  id: string;
  email: string;
  role: UserRole;
  expiresAt: string;
  inviteUrl: string;
}

export interface PlatformOverview {
  organizations: { total: number; active: number; inactive: number };
  users: number;
  topOrganizations: { organizationId: string; name: string; calls: number; flagged: number }[];
}
