import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PhoneCall, ShieldCheck, ShieldAlert, Siren, Clock, AlertTriangle } from "lucide-react";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import CategoryChart from "../components/CategoryChart";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import SeverityBadge from "../components/SeverityBadge";
import { EvaluatorBadge } from "../components/Badges";
import { useFetch } from "../hooks/useFetch";
import { callLink, formatDate } from "../utils/format";
import type { DashboardStats } from "../types";

interface Props {
  heading?: string;
  description?: string;
  children?: ReactNode; // extra sections shown above the stats (used by the super admin page)
}

export default function DashboardPage({ heading = "Dashboard", description = "Overview of monitored voice-agent calls and detected violations.", children }: Props) {
  const { data, loading, error, reload } = useFetch<{ data: DashboardStats }>("/dashboard/stats");
  const stats = data?.data ?? null;

  if (loading && !stats) return <LoadingState label="Loading dashboard..." />;
  if (error && !stats) return <ErrorState message={error} onRetry={reload} />;
  if (!stats) return null;

  const unconfirmed = stats.needsReviewCalls + stats.pendingCalls;

  return (
    <>
      <PageHeader title={heading} description={description} />
      {children}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total calls monitored" value={stats.totalCalls} icon={PhoneCall} tone="indigo" />
        <StatCard label="Safe calls" value={stats.safeCalls} icon={ShieldCheck} tone="emerald" />
        <StatCard label="Calls with violations" value={stats.callsWithViolations} icon={ShieldAlert} tone="amber" />
        <StatCard label="Critical violations" value={stats.criticalViolations} icon={Siren} tone="red" />
      </div>

      {unconfirmed > 0 && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {stats.needsReviewCalls} call(s) need review and {stats.pendingCalls} are still pending. These are not counted as safe.
          </span>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-base font-semibold">Recent violations</h2>
          {stats.recentViolations.length === 0 ? (
            <EmptyState icon={Clock} title="No violations to show" description="Submit a call transcript to see results here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentViolations.map((v) => (
                <li key={v._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{v.policyName}</p>
                    <Link to={callLink(v.callId, v.organizationId)} className="text-sm text-indigo-600 hover:text-indigo-700">
                      {v.callId}
                    </Link>
                    <span className="ml-2 text-xs text-slate-400">{formatDate(v.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <EvaluatorBadge type={v.evaluatorType} />
                    <SeverityBadge severity={v.severity} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold">Violations by category</h2>
          <CategoryChart data={stats.byCategory} />
        </section>
      </div>
    </>
  );
}