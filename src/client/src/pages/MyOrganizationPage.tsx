import { useState } from "react";
import { Loader2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import LoadingState from "../components/LoadingState";
import ErrorState from "../components/ErrorState";
import FormError from "../components/FormError";
import { btnPrimary, inputCls, labelCls } from "../components/formStyles";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { ApiError, apiSend, type FieldError } from "../services/api";
import type { Organization } from "../types";

function OrganizationForm({ org, canEdit, onSaved }: { org: Organization; canEdit: boolean; onSaved: () => void }) {
  const { refresh } = useAuth();
  const [name, setName] = useState(org.name);
  const [contactEmail, setContactEmail] = useState(org.contactEmail);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setFormError(null);
    setFieldErrors([]);
    try {
      await apiSend("PATCH", "/client/organization", { name: name.trim(), contactEmail: contactEmail.trim() });
      await refresh(); // the sidebar shows the organization name
      onSaved();
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save");
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div><label className={labelCls}>Organization name</label><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit || saving} required /></div>
      <div><label className={labelCls}>Contact email</label><input type="email" className={inputCls} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} disabled={!canEdit || saving} required /></div>
      <FormError message={formError} fieldErrors={fieldErrors} />
      {saved && <p className="text-sm text-emerald-700">Saved.</p>}
      {canEdit && (
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save changes
        </button>
      )}
    </form>
  );
}

export default function MyOrganizationPage() {
  const { user } = useAuth();
  const canEdit = user?.role === "client_admin";
  const { data, loading, error, reload } = useFetch<{ data: Organization }>("/client/organization");

  return (
    <>
      <PageHeader title="Organization" description={canEdit ? "Manage your organization's profile." : "Your organization's profile (read-only)."} />
      {loading && !data ? <LoadingState label="Loading organization..." /> : error || !data ? <ErrorState message={error ?? "Not found"} onRetry={reload} /> : <OrganizationForm org={data.data} canEdit={canEdit} onSaved={reload} />}
    </>
  );
}
