import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import FormError from "./FormError";
import InviteLinkBox from "./InviteLinkBox";
import { btnPrimary, inputCls, labelCls } from "./formStyles";
import { ApiError, apiSend, type FieldError } from "../services/api";
import type { InviteResult } from "../types";

interface Props {
  path: string; // "/client/team/invitations" or "/admin/invitations"
  extraBody?: Record<string, unknown>; // the admin endpoint also needs organizationId
  onInvited: () => void;
}

export default function InviteForm({ path, extraBody, onInvited }: Props) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"client_member" | "client_admin">("client_member");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [invite, setInvite] = useState<InviteResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors([]);
    setInvite(null);
    setSubmitting(true);
    try {
      const res = await apiSend<{ data: InviteResult }>("POST", path, { ...extraBody, email: email.trim(), role });
      setInvite(res.data);
      setEmail("");
      onInvited();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the invitation");
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <label className={labelCls}>Email address</label>
          <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com" disabled={submitting} required />
        </div>
        <div>
          <label className={labelCls}>Role</label>
          <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as typeof role)} disabled={submitting}>
            <option value="client_member">Member (read-only)</option>
            <option value="client_admin">Admin</option>
          </select>
        </div>
        <button type="submit" className={btnPrimary} disabled={submitting}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Create invitation
        </button>
      </form>
      <FormError message={error} fieldErrors={fieldErrors} />
      {invite && <InviteLinkBox invite={invite} />}
    </div>
  );
}
