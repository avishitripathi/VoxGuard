import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import FormError from "../components/FormError";
import LoadingState from "../components/LoadingState";
import { btnPrimary, inputCls, labelCls } from "../components/formStyles";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { ApiError, type FieldError } from "../services/api";
import { ROLE_LABELS } from "../utils/format";
import type { UserRole } from "../types";

interface InvitationInfo {
  email: string;
  role: UserRole;
  organizationName: string;
  expiresAt: string;
}

export default function SignupPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const { register } = useAuth();
  const navigate = useNavigate();

  // Ask the server whether this invitation is valid, and pre-fill what it knows
  const invite = useFetch<{ data: InvitationInfo }>(token ? `/auth/invitations/${encodeURIComponent(token)}` : null);

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);

  if (!token || invite.error) {
    return (
      <AuthLayout title="Invitation not valid">
        <p className="text-sm text-slate-600">
          This invitation link is missing, invalid, already used or has expired. Ask your administrator to send a new one.
        </p>
        <Link to="/login" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:text-indigo-700">Go to sign in</Link>
      </AuthLayout>
    );
  }
  if (invite.loading || !invite.data) {
    return <AuthLayout title="Checking invitation"><LoadingState label="Checking your invitation..." /></AuthLayout>;
  }
  const info = invite.data.data;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors([]);
    if (password !== confirmPassword) {
      setFieldErrors([{ path: "confirmPassword", message: "Passwords do not match" }]);
      setError("Please fix the problems below");
      return;
    }
    setSubmitting(true);
    try {
      await register({ token, name: name.trim(), password, confirmPassword });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the account");
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Create your account" subtitle={`You were invited to join ${info.organizationName} as ${ROLE_LABELS[info.role]}.`}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={labelCls}>Organization</label>
          <input className={inputCls} value={info.organizationName} readOnly disabled />
        </div>
        <div>
          <label className={labelCls}>Email address</label>
          <input className={inputCls} value={info.email} readOnly disabled />
        </div>
        <div>
          <label htmlFor="name" className={labelCls}>Full name</label>
          <input id="name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" disabled={submitting} required minLength={2} />
        </div>
        <div>
          <label htmlFor="pw" className={labelCls}>Password</label>
          <PasswordInput id="pw" value={password} onChange={setPassword} autoComplete="new-password" disabled={submitting} />
          <p className="mt-1 text-xs text-slate-500">At least 10 characters, with a letter and a number.</p>
        </div>
        <div>
          <label htmlFor="pw2" className={labelCls}>Confirm password</label>
          <PasswordInput id="pw2" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" disabled={submitting} />
        </div>
        <FormError message={error} fieldErrors={fieldErrors} />
        <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Creating account" : "Create account"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-700">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
