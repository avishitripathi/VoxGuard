import PageHeader from "../components/PageHeader";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import MembersTable from "../components/MembersTable";
import InviteForm from "../components/InviteForm";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import type { PendingInvitation, TeamUser } from "../types";

export default function TeamPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch<{ data: { users: TeamUser[]; invitations: PendingInvitation[] } }>("/client/team");

  return (
    <>
      <PageHeader title="Team" description={`People with access to ${user?.organization?.name ?? "your organization"}.`} />
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-base font-semibold">Invite a team member</h2>
        <InviteForm path="/client/team/invitations" onInvited={reload} />
      </section>
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 px-6 py-4 text-base font-semibold">Members</h2>
        {loading && !data ? <LoadingState label="Loading team..." /> : error ? <ErrorState message={error} onRetry={reload} /> : data ? (
          <MembersTable
            users={data.data.users}
            invitations={data.data.invitations}
            currentUserId={user?.id}
            userPatchPath={(id) => `/client/team/users/${id}`}
            invitationDeletePath={(id) => `/client/team/invitations/${id}`}
            onChanged={reload}
          />
        ) : null}
      </section>
    </>
  );
}
