import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import type { Violation } from "../types";
import { apiSend } from "../services/api";
import { pct } from "../utils/format";
import { useAuth } from "../hooks/useAuth";

interface Props {
  violation: Violation;
  onChanged: () => void;
}

export default function ViolationPanel({ violation: v, onChanged }: Props) {
  const { user } = useAuth();
  const canReview = user?.role === "super_admin" || user?.role === "client_admin"; // members are read-only
  const [busy, setBusy] = useState<"reviewed" | "dismissed" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function review(reviewStatus: "reviewed" | "dismissed") {
    setBusy(reviewStatus);
    setError(null);
    try {
      await apiSend("PATCH", `/violations/${v._id}/review`, { reviewStatus });
      onChanged(); // re-fetch so the screen shows what is really stored
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(null);
    }
  }

  const btn =
    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Explanation</h4>
        <p className="mt-1 text-sm text-slate-700">{v.explanation}</p>
      </div>

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Transcript evidence</h4>
        <ul className="mt-1 space-y-2">
          {v.evidence.map((e, i) => (
            <li key={i} className="rounded-lg border-l-4 border-red-300 bg-red-50/60 px-3 py-2 text-sm text-slate-800">
              {e}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-slate-600">
        Confidence: <span className="font-medium text-slate-900">{pct(v.confidenceScore)}</span>
        {v.confidenceScore < 0.6 && <span className="ml-2 text-amber-700">(low: needs a human decision)</span>}
      </p>

      {canReview ? (
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => review("reviewed")}
          disabled={busy !== null || v.reviewStatus === "reviewed"}
          className={`${btn} border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}
        >
          {busy === "reviewed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Mark reviewed
        </button>
        <button
          onClick={() => review("dismissed")}
          disabled={busy !== null || v.reviewStatus === "dismissed"}
          className={`${btn} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          {busy === "dismissed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          Dismiss as false alarm
        </button>
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
      ) : (
        <p className="text-xs text-slate-500">Only administrators can mark violations as reviewed or dismissed.</p>
      )}
    </div>
  );
}