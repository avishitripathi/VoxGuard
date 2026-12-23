import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Search, PhoneCall } from "lucide-react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import Pagination from "../components/Pagination";
import NewCallModal from "../components/NewCallModal";
import { StatusBadge, AiStatusBadge } from "../components/Badges";
import { useFetch } from "../hooks/useFetch";
import { useDebounce } from "../hooks/useDebounce";
import { qs } from "../services/api";
import { callLink, formatDate } from "../utils/format";
import { useAuth } from "../hooks/useAuth";
import { useOrganizations } from "../hooks/useOrganizations";
import type { Call, Paginated } from "../types";

export default function CallsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isSuper = user?.role === "super_admin";
  const { organizations } = useOrganizations(isSuper);
  const [orgFilter, setOrgFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const search = useDebounce(searchInput);

  const { data, loading, error, reload } = useFetch<Paginated<Call>>(
    `/calls${qs({ page, limit: 10, search, status, organizationId: orgFilter })}`
  );

  const calls = data?.data ?? [];
  const filtered = search !== "" || status !== "" || orgFilter !== "";

  return (
    <>
      <PageHeader
        title="Call Monitoring"
        description="Submit transcripts and review audit results."
        action={
          <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            <Plus className="h-4 w-4" /> New call
          </button>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
              placeholder="Search by call, customer or agent ID"
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          {isSuper && (
            <select value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">All organizations</option>
              {organizations.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
            </select>
          )}
          <select
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="safe">Safe</option>
            <option value="violation">Violation</option>
            <option value="needs_review">Needs review</option>
            <option value="pending">Pending</option>
          </select>
        </div>

        {loading && !data ? (
          <LoadingState label="Loading calls..." />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : calls.length === 0 ? (
          <EmptyState
            icon={PhoneCall}
            title={filtered ? "No calls match your filters" : "No calls yet"}
            description={filtered ? "Try a different search or status." : "Submit a transcript with the New call button."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">Call ID</th>
                    {isSuper && <th className="px-4 py-3 font-medium">Organization</th>}
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Agent</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">AI evaluation</th>
                    <th className="px-4 py-3 font-medium">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calls.map((c) => (
                    <tr key={c._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <Link to={callLink(c.callId, c.organizationId)} className="font-medium text-indigo-600 hover:text-indigo-700">
                          {c.callId}
                        </Link>
                      </td>
                      {isSuper && <td className="px-4 py-3 text-slate-600">{c.organizationName}</td>}
                      <td className="px-4 py-3 text-slate-600">{c.customerId}</td>
                      <td className="px-4 py-3 text-slate-600">{c.agentId}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-3"><AiStatusBadge status={c.aiStatus} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && <Pagination pagination={data.pagination} onChange={setPage} />}
          </>
        )}
      </div>

      {showForm && (
        <NewCallModal
          onClose={() => setShowForm(false)}
          onCreated={(callId, organizationId) => navigate(callLink(callId, organizationId))}
        />
      )}
    </>
  );
}