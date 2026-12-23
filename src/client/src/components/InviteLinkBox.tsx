import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { InviteResult } from "../types";
import { formatDate } from "../utils/format";

// Shows a freshly created invitation link. VoxGuard has no email service, so the admin copies and sends it.
export default function InviteLinkBox({ invite }: { invite: InviteResult }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is still selectable below */
    }
  }
  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-medium text-emerald-800">Invitation created for {invite.email}</p>
      <p className="mt-1 text-emerald-700">
        Send them this link. It is shown only once and expires {formatDate(invite.expiresAt)}.
      </p>
      <div className="mt-3 flex gap-2">
        <input readOnly value={invite.inviteUrl} onFocus={(e) => e.target.select()} className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs text-slate-700" />
        <button type="button" onClick={copy} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}
