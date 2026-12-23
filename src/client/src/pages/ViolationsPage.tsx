import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Search, ShieldAlert } from "lucide-react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import Pagination from "../components/Pagination";
import SeverityBadge from "../components/SeverityBadge";
import ViolationPanel from "../components/ViolationPanel";
import { ReviewBadge, EvaluatorBadge } from "../components/Badges";
import { useFetch } from "../hooks/useFetch";
import { useDebounce } from "../hooks/useDebounce";
import { qs } from "../services/api";
import { CATEGORY_LABELS, REVIEW_LABELS, callLink, formatDate, pct } from "../utils/format";
import type { Paginated, Violation } from "../types";

const select = "rounded-lg border border-slate-300 px-3 py-2 text-sm";

export default function ViolationsPage() {
  const [filters, setFilters] = useState({ search: "", severity: "", category: "", reviewStatus: "", evaluatorType: "" });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);
  const search = useDebounce(filters.search);

  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1); // a new filter always starts from page 1
  };

  const { data, loading, error, reload } = useFetch<Paginated<Violation>>(
    `/violations${qs({ page, limit: 10, ...filters, search })}`
  );

  const violations = data?.data ?? [];
  const filtered = Object.values({ ...filters, search }).some((v) => v !== "");

  return (
    <>
      <PageHeader title="Violations" description="Review detected policy violations and their transcript evidence." />

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={filters.search}
              onChange={(e) => setFilter("search", e.target.value)}
              placeholder="Search call ID, policy or explanation"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <select className={select} value={filters.severity} onChange={(e) => setFilter("severity", e.target.value)}>
            <option value="">All severities</option>
            {["critical", "high", "medium", "low"].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
          <select className={select} value={filters.category} onChange={(e) => setFilter("category", e.target.value)}>
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className={select} value={filters.reviewStatus} onChange={(e) => setFilter("reviewStatus", e.target.value)}>
            <option value="">All review states</option>
            {Object.entries(REVIEW_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <select className={select} value={filters.evaluatorType} onChange={(e) => setFilter("evaluatorType", e.target.value)}>
            <option value="">All evaluators</option>
            <option value="rule_engine">Rule engine</option>
            <option value="gemini">Gemini</option>
          </select>
        </div>

        {loading && !data ? (
          <LoadingState label="Loading violations..." />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : violations.length === 0 ? (
          <EmptyState
            icon={ShieldAlert}
            title={filtered ? "No violations match your filters" : "No violations recorded"}
            description={filtered ? "Try changing or clearing the filters." : "Violations appear here after calls have been analyzed."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-10 px-4 py-3" />
                    <th className="px-4 py-3 font-medium">Policy</th>
                    <th className="px-4 py-3 font-medium">Call</th>
                    <th className="px-4 py-3 font-medium">Severity</th>
                    <th className="px-4 py-3 font-medium">Confidence</th>
                    <th className="px-4 py-3 font-medium">Evaluator</th>
                    <th className="px-4 py-3 font-medium">Review</th>
                    <th className="px-4 py-3 font-medium">Detected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {violations.map((v) => {
                    const open = expanded === v._id;
                    return (
                      <Fragment key={v._id}>
                        <tr className="cursor-pointer hover:bg-slate-50" onClick={() => setExpanded(open ? null : v._id)}>
                          <td className="px-4 py-3 text-slate-400">
                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">{v.policyName}</td>
                          <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                            <Link to={callLink(v.callId, v.organizationId)} className="text-indigo-600 hover:text-indigo-700">{v.callId}</Link>
                          </td>
                          <td className="px-4 py-3"><SeverityBadge severity={v.severity} /></td>
                          <td className="px-4 py-3 text-slate-600">{pct(v.confidenceScore)}</td>
                          <td className="px-4 py-3"><EvaluatorBadge type={v.evaluatorType} /></td>
                          <td className="px-4 py-3"><ReviewBadge status={v.reviewStatus} /></td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(v.createdAt)}</td>
                        </tr>
                        {open && (
                          <tr className="bg-slate-50/60">
                            <td colSpan={8} className="px-6 py-5"><ViolationPanel violation={v} onChanged={reload} /></td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {data && <Pagination pagination={data.pagination} onChange={setPage} />}
          </>
        )}
      </div>
    </>
  );
}