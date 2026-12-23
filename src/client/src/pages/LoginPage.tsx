import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import FormError from "../components/FormError";
import { btnPrimary, inputCls, labelCls } from "../components/formStyles";
import { useAuth } from "../hooks/useAuth";
import { ApiError, type FieldError } from "../services/api";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors([]);
    setSubmitting(true);
    try {
      await login(email.trim(), password, remember);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Sign in" subtitle="Access your organization's voice-agent audits.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email" className={labelCls}>Email address</label>
          <input id="email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" placeholder="you@company.com" disabled={submitting} required />
        </div>
        <div>
          <label htmlFor="password" className={labelCls}>Password</label>
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" disabled={submitting} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />
          Keep me signed in for 7 days
        </label>
        <FormError message={error} fieldErrors={fieldErrors} />
        <button type="submit" disabled={submitting} className={`${btnPrimary} w-full`}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Signing in" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-center text-xs text-slate-500">
        VoxGuard is invite-only. Ask your administrator for an invitation link.
      </p>
    </AuthLayout>
  );
}
