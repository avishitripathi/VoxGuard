import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import PageHeader from "../components/PageHeader";
import FormError from "../components/FormError";
import PasswordInput from "../components/PasswordInput";
import { btnPrimary, btnSecondary, inputCls, labelCls } from "../components/formStyles";
import { useAuth } from "../hooks/useAuth";
import { ApiError, apiSend, type FieldError } from "../services/api";
import { ROLE_LABELS } from "../utils/format";

export default function ProfilePage() {
  const { user, refresh, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwFields, setPwFields] = useState<FieldError[]>([]);
  const [pwOk, setPwOk] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  if (!user) return null;

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setSavingName(true);
    setNameMsg(null);
    try {
      await apiSend("PATCH", "/auth/me", { name: name.trim() });
      await refresh();
      setNameMsg({ ok: true, text: "Saved." });
    } catch (err) {
      setNameMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save" });
    } finally {
      setSavingName(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwFields([]);
    setPwOk(false);
    setSavingPw(true);
    try {
      await apiSend("POST", "/auth/change-password", { currentPassword: current, newPassword: next, confirmPassword: confirm });
      setCurrent(""); setNext(""); setConfirm("");
      setPwOk(true);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Could not change the password");
      if (err instanceof ApiError) setPwFields(err.fieldErrors);
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <>
      <PageHeader title="Profile" description="Your account settings." action={<button className={btnSecondary} onClick={() => void logout()}><LogOut className="h-4 w-4" /> Sign out</button>} />
      <div className="grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={saveName} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Account</h2>
          <div><label className={labelCls}>Email</label><input className={inputCls} value={user.email} disabled /></div>
          <div><label className={labelCls}>Role</label><input className={inputCls} value={ROLE_LABELS[user.role]} disabled /></div>
          {user.organization && <div><label className={labelCls}>Organization</label><input className={inputCls} value={user.organization.name} disabled /></div>}
          <div><label className={labelCls}>Full name</label><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} disabled={savingName} required minLength={2} /></div>
          {nameMsg && <p className={`text-sm ${nameMsg.ok ? "text-emerald-700" : "text-red-600"}`}>{nameMsg.text}</p>}
          <button type="submit" className={btnPrimary} disabled={savingName}>{savingName && <Loader2 className="h-4 w-4 animate-spin" />} Save name</button>
        </form>

        <form onSubmit={changePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold">Change password</h2>
          <div><label className={labelCls}>Current password</label><PasswordInput value={current} onChange={setCurrent} autoComplete="current-password" disabled={savingPw} /></div>
          <div><label className={labelCls}>New password</label><PasswordInput value={next} onChange={setNext} autoComplete="new-password" disabled={savingPw} /></div>
          <div><label className={labelCls}>Confirm new password</label><PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={savingPw} /></div>
          <p className="text-xs text-slate-500">At least 10 characters with a letter and a number. Other devices are signed out.</p>
          <FormError message={pwError} fieldErrors={pwFields} />
          {pwOk && <p className="text-sm text-emerald-700">Password changed.</p>}
          <button type="submit" className={btnPrimary} disabled={savingPw}>{savingPw && <Loader2 className="h-4 w-4 animate-spin" />} Change password</button>
        </form>
      </div>
    </>
  );
}
