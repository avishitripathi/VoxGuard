import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Loader2, Plus, Search, X } from "lucide-react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import Pagination from "../components/Pagination";
import FormError from "../components/FormError";
import InviteLinkBox from "../components/InviteLinkBox";
import { btnPrimary, btnSecondary, inputCls, labelCls, orgStatusBadge } from "../components/formStyles";
import { useFetch } from "../hooks/useFetch";
import { useDebounce } from "../hooks/useDebounce";
import { ApiError, apiSend, qs, type FieldError } from "../services/api";
import { formatDate } from "../utils/format";
import type { InviteResult, Organization, Paginated } from "../types";

function CreateOrganizationModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [invite, setInvite] = useState<InviteResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors([]);
    setSubmitting(true);
    try {
      const res = await apiSend<{ data: { invitation: InviteResult } }>("POST", "/admin/organizations", {
        name: name.trim(),
        contactEmail: contactEmail.trim(),
        adminEmail: adminEmail.trim(),
      });
      setInvite(res.data.invitation);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the organization");
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
      <div className="my-8 w-full max-w-lg rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold">New organization</h2>
          <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        {invite ? (
          <div className="space-y-4 px-6 py-5">
            <InviteLinkBox invite={invite} />
            <div className="flex justify-end"><button onClick={onClose} className={btnPrimary}>Done</button></div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="space-y-4 px-6 py-5">
              <div><label className={labelCls}>Organization name</label><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} disabled={submitting} required /></div>
              <div><label className={labelCls}>Contact email</label><input type="email" className={inputCls} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} disabled={submitting} required /></div>
              <div>
                <label className={labelCls}>First Client Admin's email</label>
                <input type="email" className={inputCls} value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} disabled={submitting} required />
                <p className="mt-1 text-xs text-slate-500">They receive an invitation link to create their account.</p>
              </div>
              <FormError message={error} fieldErrors={fieldErrors} />
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button type="button" onClick={onClose} className={btnSecondary} disabled={submitting}>Cancel</button>
              <button type="submit" className={btnPrimary} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />} Create and invite
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function OrganizationsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const search = useDebounce(searchInput);

  const { data, loading, error, reload } = useFetch<Paginated<Organization>>(`/admin/organizations${qs({ page, limit: 10, search, status })}`);
  const orgs = data?.data ?? [];

  return (
    <>
      <PageHeader
        title="Organizations"
        description="Client organizations using VoxGuard."
        action={<button className={btnPrimary} onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" /> New organization</button>}
      />
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input value={searchInput} onChange={(e) => { setSearchInput(e.target.value); setPage(1); }} placeholder="Search by organization name" className={`${inputCls} pl-9`} />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {loading && !data ? <LoadingState label="Loading organizations..." /> : error ? <ErrorState message={error} onRetry={reload} /> : orgs.length === 0 ? (
          <EmptyState icon={Building2} title="No organizations found" description="Create an organization to invite its first administrator." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Contact</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Users</th><th className="px-4 py-3 font-medium">Calls</th><th className="px-4 py-3 font-medium">Created</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orgs.map((o) => (
                    <tr key={o._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3"><Link to={`/admin/organizations/${o._id}`} className="font-medium text-indigo-600 hover:text-indigo-700">{o.name}</Link></td>
                      <td className="px-4 py-3 text-slate-600">{o.contactEmail}</td>
                      <td className="px-4 py-3"><span className={orgStatusBadge(o.status === "active")}>{o.status === "active" ? "Active" : "Inactive"}</span></td>
                      <td className="px-4 py-3 text-slate-600">{o.userCount ?? 0}</td>
                      <td className="px-4 py-3 text-slate-600">{o.callCount ?? 0}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && <Pagination pagination={data.pagination} onChange={setPage} />}
          </>
        )}
      </div>
      {showCreate && <CreateOrganizationModal onClose={() => setShowCreate(false)} onCreated={reload} />}
    </>
  );
}
