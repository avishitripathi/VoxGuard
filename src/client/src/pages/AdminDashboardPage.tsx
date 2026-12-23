import { Link } from "react-router-dom";
import { Building2, Users, Building } from "lucide-react";
import DashboardPage from "./DashboardPage";
import StatCard from "../components/StatCard";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import { useFetch } from "../hooks/useFetch";
import type { PlatformOverview } from "../types";

// Platform owner view: organization/user totals + busiest organizations, followed by the
// same call/violation analytics as clients see (here across ALL organizations).
export default function AdminDashboardPage() {
  const { data, loading, error, reload } = useFetch<{ data: PlatformOverview }>("/admin/overview");
  const o = data?.data;

  return (
    <DashboardPage heading="Platform overview" description="Activity across every client organization.">
      {loading && !o ? (
        <LoadingState label="Loading platform overview..." />
      ) : error && !o ? (
        <ErrorState message={error} onRetry={reload} />
      ) : o ? (
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-3">
            <StatCard label="Organizations" value={o.organizations.total} icon={Building2} tone="indigo" />
            <StatCard label="Active organizations" value={o.organizations.active} icon={Building} tone="emerald" />
            <StatCard label="Client users" value={o.users} icon={Users} tone="amber" />
          </div>
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            <h2 className="mb-4 text-base font-semibold">Most active organizations</h2>
            {o.topOrganizations.length === 0 ? (
              <p className="text-sm text-slate-500">No calls have been submitted yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="py-2 font-medium">Organization</th><th className="py-2 font-medium">Calls</th><th className="py-2 font-medium">With violations</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {o.topOrganizations.map((t) => (
                    <tr key={t.organizationId}>
                      <td className="py-2"><Link className="font-medium text-indigo-600 hover:text-indigo-700" to={`/admin/organizations/${t.organizationId}`}>{t.name}</Link></td>
                      <td className="py-2 text-slate-600">{t.calls}</td>
                      <td className="py-2 text-slate-600">{t.flagged}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      ) : null}
    </DashboardPage>
  );
}
