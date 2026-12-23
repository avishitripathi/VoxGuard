import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import StatCard from "../components/StatCard";
import MembersTable from "../components/MembersTable";
import InviteForm from "../components/InviteForm";
import { btnSecondary, orgStatusBadge } from "../components/formStyles";
import { PhoneCall, ShieldAlert, ShieldCheck, Siren } from "lucide-react";
import { useFetch } from "../hooks/useFetch";
import { apiSend } from "../services/api";
import type { Organization, PendingInvitation, TeamUser } from "../types";

interface Detail {
  organization: Organization;
  users: TeamUser[];
  pendingInvitations: PendingInvitation[];
  stats: { totalCalls: number; safeCalls: number; callsWithViolations: number; needsReviewCalls: number; violations: number };
}

export default function OrganizationDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<{ data: Detail }>(id ? `/admin/organizations/${id}` : null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const back = (
    <Link to="/admin/organizations" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700">
      <ArrowLeft className="h-4 w-4" /> Back to organizations
    </Link>
  );
  if (loading && !data) return <>{back}<LoadingState label="Loading organization..." /></>;
  if (error || !data) return <>{back}<ErrorState message={error ?? "Not found"} onRetry={reload} /></>;

  const { organization: org, users, pendingInvitations, stats } = data.data;
  const active = org.status === "active";

  async function toggleStatus() {
    setBusy(true);
    setActionError(null);
    try {
      await apiSend("PATCH", `/admin/organizations/${org._id}`, { status: active ? "inactive" : "active" });
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {back}
      <PageHeader
        title={org.name}
        description={`Contact: ${org.contactEmail}`}
        action={
          <div className="flex items-center gap-3">
            <span className={orgStatusBadge(active)}>{active ? "Active" : "Inactive"}</span>
            <button className={btnSecondary} onClick={toggleStatus} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{active ? "Deactivate organization" : "Reactivate organization"}
            </button>
          </div>
        }
      />
      {actionError && <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}
      {!active && <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">This organization is inactive: its users cannot sign in or use the API.</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Calls" value={stats.totalCalls} icon={PhoneCall} tone="indigo" />
        <StatCard label="Safe calls" value={stats.safeCalls} icon={ShieldCheck} tone="emerald" />
        <StatCard label="Calls with violations" value={stats.callsWithViolations} icon={ShieldAlert} tone="amber" />
        <StatCard label="Open violations" value={stats.violations} icon={Siren} tone="red" />
      </div>
      <p className="mt-2 text-sm text-slate-500">
        {stats.needsReviewCalls} call(s) need review.{" "}
        <Link className="font-medium text-indigo-600 hover:text-indigo-700" to={`/calls`}>View all calls</Link>
      </p>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-semibold">Invite a user to {org.name}</h2>
        <InviteForm path="/admin/invitations" extraBody={{ organizationId: org._id }} onInvited={reload} />
      </section>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 px-6 py-4 text-base font-semibold">Users</h2>
        <MembersTable users={users} invitations={pendingInvitations} userPatchPath={(uid) => `/admin/users/${uid}`} onChanged={reload} />
      </section>
    </>
  );
}
