import type { AiStatus, CallStatus, EvaluatorType, ReviewStatus } from "../types";
import { CALL_STATUS_LABELS, REVIEW_LABELS } from "../utils/format";

const base = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset";

const callStyles: Record<CallStatus, string> = {
  safe: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  violation: "bg-red-50 text-red-700 ring-red-200",
  needs_review: "bg-amber-50 text-amber-700 ring-amber-200",
  pending: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusBadge({ status }: { status: CallStatus }) {
  return <span className={`${base} ${callStyles[status]}`}>{CALL_STATUS_LABELS[status]}</span>;
}

const reviewStyles: Record<ReviewStatus, string> = {
  pending: "bg-slate-100 text-slate-600 ring-slate-200",
  needs_manual_review: "bg-amber-50 text-amber-700 ring-amber-200",
  reviewed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  dismissed: "bg-slate-50 text-slate-500 ring-slate-200",
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  return <span className={`${base} ${reviewStyles[status]}`}>{REVIEW_LABELS[status]}</span>;
}

export function EvaluatorBadge({ type }: { type: EvaluatorType }) {
  const style =
    type === "gemini"
      ? "bg-violet-50 text-violet-700 ring-violet-200"
      : "bg-sky-50 text-sky-700 ring-sky-200";
  return <span className={`${base} ${style}`}>{type === "gemini" ? "Gemini" : "Rule engine"}</span>;
}

export function AiStatusBadge({ status }: { status?: AiStatus }) {
  if (status === "completed") return <span className="text-sm text-slate-600">Completed</span>;
  if (status === "failed") return <span className="text-sm font-medium text-red-600">Failed</span>;
  return <span className="text-sm text-slate-400">Not completed</span>;
}