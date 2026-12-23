import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { PendingInvitation, TeamUser } from "../types";
import { apiDelete, apiSend } from "../services/api";
import { ROLE_LABELS, formatDate } from "../utils/format";
import { orgStatusBadge } from "./formStyles";

interface Props {
  users: TeamUser[];
  invitations: PendingInvitation[];
  currentUserId?: string;
  userPatchPath: (id: string) => string; // admin and client use different endpoints
  invitationDeletePath?: (id: string) => string; // omitted when revoking is not supported
  onChanged: () => void;
}

// Shared by the Team page (client admin) and the Organization detail page (super admin)
export default function MembersTable({ users, invitations, currentUserId, userPatchPath, invitationDeletePath, onChanged }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }
  const link = "text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-40";

  return (
    <div>
      {error && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Email</th><th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Joined</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3 text-slate-600">{ROLE_LABELS[u.role]}</td>
                <td className="px-4 py-3"><span className={orgStatusBadge(u.isActive)}>{u.isActive ? "Active" : "Deactivated"}</span></td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3 text-right">
                  {u._id !== currentUserId && (
                    <button className={link} disabled={busy === u._id} onClick={() => run(u._id, () => apiSend("PATCH", userPatchPath(u._id), { isActive: !u.isActive }))}>
                      {busy === u._id ? <Loader2 className="inline h-4 w-4 animate-spin" /> : u.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invitations.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 px-4 text-sm font-semibold text-slate-700">Pending invitations</h3>
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-slate-100">
              {invitations.map((i) => (
                <tr key={i._id}>
                  <td className="px-4 py-2 text-slate-700">{i.email}</td>
                  <td className="px-4 py-2 text-slate-600">{ROLE_LABELS[i.role]}</td>
                  <td className="px-4 py-2 text-slate-500">expires {formatDate(i.expiresAt)}</td>
                  <td className="px-4 py-2 text-right">
                    {invitationDeletePath && (
                      <button className={link} disabled={busy === i._id} onClick={() => run(i._id, () => apiDelete(invitationDeletePath(i._id)))}>Revoke</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
