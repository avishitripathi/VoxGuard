import { useState } from "react";
import { ScrollText } from "lucide-react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import SeverityBadge from "../components/SeverityBadge";
import { useFetch } from "../hooks/useFetch";
import { apiSend } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import type { Policy } from "../types";

export default function PoliciesPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "super_admin"; // policies are global: only the platform owner changes them
  const { data, loading, error, reload } = useFetch<{ data: Policy[] }>("/policies");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function toggle(p: Policy) {
    setBusyId(p._id);
    setActionError(null);
    try {
      await apiSend("PATCH", `/policies/${p._id}`, { enabled: !p.enabled });
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  const policies = data?.data ?? [];

  return (
    <>
      <PageHeader title="Policies" description={canEdit ? "View and enable or disable the safety policies used during analysis." : "The safety policies applied to every analyzed call."} />

      {actionError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading && !data ? (
          <LoadingState label="Loading policies..." />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : policies.length === 0 ? (
          <EmptyState icon={ScrollText} title="No policies found" description="Restart the backend to seed the default policies." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {policies.map((p) => (
              <li key={p._id} className="flex items-start justify-between gap-4 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium text-slate-900">{p.name}</h3>
                    <SeverityBadge severity={p.severity} />
                  </div>
                  <p className="mt-1 max-w-2xl text-sm text-slate-500">{p.description}</p>
                </div>
                {canEdit ? (
                  <button
                  role="switch"
                  aria-checked={p.enabled}
                  aria-label={`${p.enabled ? "Disable" : "Enable"} ${p.name}`}
                  disabled={busyId === p._id}
                  onClick={() => toggle(p)}
                  className={`relative mt-1 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${p.enabled ? "bg-indigo-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${p.enabled ? "left-[22px]" : "left-0.5"}`} />
                </button>
                ) : (
                  <span className={`mt-1 shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${p.enabled ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>{p.enabled ? "Enabled" : "Disabled"}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {canEdit ? "Disabling a policy affects future analyses only. Existing violations are kept." : "Policies are managed by the VoxGuard platform administrator."}
      </p>
    </>
  );
}