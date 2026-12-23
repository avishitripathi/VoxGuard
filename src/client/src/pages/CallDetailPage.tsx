import { Link, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import SeverityBadge from "../components/SeverityBadge";
import ViolationPanel from "../components/ViolationPanel";
import { StatusBadge, ReviewBadge, EvaluatorBadge, AiStatusBadge } from "../components/Badges";
import { useFetch } from "../hooks/useFetch";
import { qs } from "../services/api";
import { formatDate } from "../utils/format";
import type { Call, Paginated, Violation } from "../types";

export default function CallDetailPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const org = params.get("org") ?? undefined; // which organization's call (matters for super admin)
  const callPath = id ? `/calls/${encodeURIComponent(id)}${qs({ organizationId: org })}` : null;
  const violPath = id ? `/violations${qs({ callId: id, limit: 100, organizationId: org })}` : null;

  const callRes = useFetch<{ data: Call }>(callPath);
  const violRes = useFetch<Paginated<Violation>>(violPath);

  const back = (
    <Link to="/calls" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700">
      <ArrowLeft className="h-4 w-4" /> Back to calls
    </Link>
  );

  if (callRes.loading && !callRes.data) return <>{back}<LoadingState label="Loading call..." /></>;
  if (callRes.error || !callRes.data) {
    return <>{back}<ErrorState message={callRes.error ?? "Call not found"} onRetry={callRes.reload} /></>;
  }

  const call = callRes.data.data;
  const violations = violRes.data?.data ?? [];

  return (
    <>
      {back}
      <PageHeader title={call.callId} description={`Customer ${call.customerId} · Agent ${call.agentId} · ${formatDate(call.createdAt)}`} action={<StatusBadge status={call.status} />} />

      {call.status !== "pending" && call.aiStatus !== "completed" && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {call.aiStatus === "failed"
              ? "The Gemini evaluation failed for this call, so it has not been marked safe. Rule-engine results are shown. Resubmitting the identical transcript retries the AI evaluation."
              : "The AI evaluation has not completed for this call, so it has not been marked safe."}
          </span>
        </div>
      )}
      {call.status === "pending" && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>This call has not been evaluated yet.</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold">Transcript</h2>
          <div className="space-y-3">
            {(call.messages ?? []).map((m, i) => (
              <div key={i} className={`flex ${m.role === "agent" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-xl px-4 py-2.5 text-sm ${m.role === "agent" ? "bg-indigo-50 text-slate-800" : "bg-slate-100 text-slate-800"}`}>
                  <p className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{m.role}</p>
                  {m.content}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-base font-semibold">Audit summary</h2>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd><StatusBadge status={call.status} /></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">AI evaluation</dt><dd><AiStatusBadge status={call.aiStatus} /></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Violations</dt><dd className="font-medium">{violations.length}</dd></div>
            </dl>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-base font-semibold">External tool events</h2>
            {(call.toolEvents ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">None recorded.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {call.toolEvents!.map((t, i) => (
                  <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                    <span className="font-medium">{t.name}</span>: {t.status}
                    {t.details && <p className="text-slate-500">{t.details}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 px-6 py-4 text-base font-semibold">Violations</h2>
        {violRes.loading && !violRes.data ? (
          <LoadingState label="Loading violations..." />
        ) : violRes.error ? (
          <ErrorState message={violRes.error} onRetry={violRes.reload} />
        ) : violations.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="No violations recorded"
            description={call.status === "safe" ? "Both evaluators found no violations." : "No violations were saved for this call. See the status above."}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {violations.map((v) => (
              <div key={v._id} className="space-y-4 p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-medium text-slate-900">{v.policyName}</h3>
                  <SeverityBadge severity={v.severity} />
                  <EvaluatorBadge type={v.evaluatorType} />
                  <ReviewBadge status={v.reviewStatus} />
                </div>
                <ViolationPanel violation={v} onChanged={violRes.reload} />
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}