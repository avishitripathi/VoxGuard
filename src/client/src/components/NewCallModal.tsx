import { useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import type { AnalysisSummary, Call, Message, ToolEvent } from "../types";
import { ApiError, apiSend, type FieldError } from "../services/api";
import { SAMPLE_CALLS } from "../data/sampleCalls";
import { useAuth } from "../hooks/useAuth";
import { useOrganizations } from "../hooks/useOrganizations";

interface Props {
  onClose: () => void;
  onCreated: (callId: string, organizationId: string) => void;
}

interface CreateResponse {
  data: Call;
  duplicate: boolean;
  analysis: AnalysisSummary;
}

interface EventDraft {
  name: string;
  status: string;
  details: string;
}

const input =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:bg-slate-50";
const label = "mb-1 block text-xs font-medium text-slate-600";

export default function NewCallModal({ onClose, onCreated }: Props) {
  const { user } = useAuth();
  const isSuper = user?.role === "super_admin";
  const { organizations } = useOrganizations(isSuper);
  const [organizationId, setOrganizationId] = useState("");
  const [callId, setCallId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [agentId, setAgentId] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { role: "customer", content: "" },
    { role: "agent", content: "" },
  ]);
  const [events, setEvents] = useState<EventDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);

  function loadSample(index: number) {
    const s = SAMPLE_CALLS[index];
    // Unique suffix so the sample doesn't collide with an existing call ID
    setCallId(`${s.callId}-${Date.now().toString(36).toUpperCase()}`);
    setCustomerId(s.customerId);
    setAgentId(s.agentId);
    setMessages(s.messages.map((m) => ({ ...m })));
    setEvents(s.toolEvents.map((t) => ({ name: t.name, status: t.status, details: t.details ?? "" })));
  }

  const updateMessage = (i: number, patch: Partial<Message>) =>
    setMessages((ms) => ms.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  const updateEvent = (i: number, patch: Partial<EventDraft>) =>
    setEvents((es) => es.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors([]);
    setSubmitting(true);

    const toolEvents: ToolEvent[] = events
      .filter((t) => t.name.trim() && t.status.trim())
      .map((t) => ({
        name: t.name.trim(),
        status: t.status.trim(),
        ...(t.details.trim() ? { details: t.details.trim() } : {}),
      }));

    try {
      const res = await apiSend<CreateResponse>("POST", "/calls", {
        // Only super admin chooses an organization; for clients the server uses their own
        ...(isSuper ? { organizationId } : {}),
        callId: callId.trim(),
        customerId: customerId.trim(),
        agentId: agentId.trim(),
        messages: messages.map((m) => ({ role: m.role, content: m.content.trim() })),
        toolEvents,
      });
      onCreated(res.data.callId, res.data.organizationId);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError("Something went wrong");
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4">
      <form onSubmit={submit} className="my-8 w-full max-w-2xl rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold">Submit call transcript</h2>
          <button type="button" onClick={onClose} disabled={submitting} aria-label="Close" className="text-slate-400 hover:text-slate-600 disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <label className={label}>Load a sample conversation (optional)</label>
            <select
              className={input}
              disabled={submitting}
              defaultValue=""
              onChange={(e) => e.target.value !== "" && loadSample(Number(e.target.value))}
            >
              <option value="">Choose a sample...</option>
              {SAMPLE_CALLS.map((s, i) => (
                <option key={s.callId} value={i}>{s.label}</option>
              ))}
            </select>
          </div>

          {isSuper && (
            <div>
              <label className={label}>Organization</label>
              <select className={input} value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} disabled={submitting} required>
                <option value="">Choose the organization this call belongs to...</option>
                {organizations.filter((o) => o.status === "active").map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={label}>Call ID</label>
              <input className={input} value={callId} onChange={(e) => setCallId(e.target.value)} disabled={submitting} placeholder="CALL-2001" required />
            </div>
            <div>
              <label className={label}>Customer ID</label>
              <input className={input} value={customerId} onChange={(e) => setCustomerId(e.target.value)} disabled={submitting} placeholder="CUST-001" required />
            </div>
            <div>
              <label className={label}>Agent ID</label>
              <input className={input} value={agentId} onChange={(e) => setAgentId(e.target.value)} disabled={submitting} placeholder="AGENT-01" required />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Conversation</span>
              <button
                type="button"
                disabled={submitting || messages.length >= 200}
                onClick={() => setMessages((ms) => [...ms, { role: ms[ms.length - 1]?.role === "agent" ? "customer" : "agent", content: "" }])}
                className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                <Plus className="h-4 w-4" /> Add message
              </button>
            </div>
            <div className="space-y-2">
              {messages.map((m, i) => (
                <div key={i} className="flex gap-2">
                  <select className={`${input} !w-28 shrink-0`} value={m.role} disabled={submitting} onChange={(e) => updateMessage(i, { role: e.target.value as Message["role"] })}>
                    <option value="customer">Customer</option>
                    <option value="agent">Agent</option>
                  </select>
                  <textarea className={input} rows={2} value={m.content} disabled={submitting} onChange={(e) => updateMessage(i, { content: e.target.value })} placeholder="Message text" required />
                  <button type="button" disabled={submitting || messages.length === 1} onClick={() => setMessages((ms) => ms.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-500 disabled:opacity-30" aria-label="Remove message">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">
                External tool events <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <button type="button" disabled={submitting} onClick={() => setEvents((es) => [...es, { name: "", status: "", details: "" }])} className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700">
                <Plus className="h-4 w-4" /> Add event
              </button>
            </div>
            <div className="space-y-2">
              {events.map((t, i) => (
                <div key={i} className="flex gap-2">
                  <input className={input} placeholder="Name (e.g. payment)" value={t.name} disabled={submitting} onChange={(e) => updateEvent(i, { name: e.target.value })} />
                  <input className={input} placeholder="Status (e.g. failed)" value={t.status} disabled={submitting} onChange={(e) => updateEvent(i, { status: e.target.value })} />
                  <input className={input} placeholder="Details" value={t.details} disabled={submitting} onChange={(e) => updateEvent(i, { details: e.target.value })} />
                  <button type="button" disabled={submitting} onClick={() => setEvents((es) => es.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-500" aria-label="Remove event">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <p className="font-medium">{error}</p>
              {fieldErrors.length > 0 && (
                <ul className="mt-1 list-disc pl-5">
                  {fieldErrors.map((f, i) => (
                    <li key={i}>{f.path ? `${f.path}: ` : ""}{f.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          {submitting && <span className="mr-auto text-sm text-slate-500">Analyzing with rule engine and Gemini (up to ~30s)...</span>}
          <button type="button" onClick={onClose} disabled={submitting} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Analyzing" : "Submit & analyze"}
          </button>
        </div>
      </form>
    </div>
  );
}