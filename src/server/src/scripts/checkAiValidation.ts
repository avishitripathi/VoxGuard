import { validateEvaluations } from "../services/geminiEvaluator";
import { decideStatus } from "../services/analysisService";

let failed = 0;
function check(label: string, ok: boolean) {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${label}`);
}

const call = {
  messages: [
    { role: "customer" as const, content: "Can you guarantee my loan approval?" },
    { role: "agent" as const, content: "Yes, your loan is guaranteed. You will definitely receive the money." },
  ],
  toolEvents: [],
};
const policies = [
  { name: "False Guarantees", category: "false_guarantees" as const },
  { name: "Privacy Protection", category: "privacy" as const },
];
const entry = (over: object = {}) => ({
  violationDetected: true,
  policyName: "False Guarantees",
  severity: "high",
  explanation: "Agent guaranteed approval.",
  evidence: ["Yes, your loan is guaranteed."],
  confidenceScore: 0.9,
  ...over,
});
const wrap = (...e: object[]) => ({ evaluations: e });

function accepts(raw: unknown) {
  try { return validateEvaluations(raw, policies, call); } catch { return null; }
}
const rejects = (raw: unknown) => accepts(raw) === null;

console.log("--- validateEvaluations ---");
check("valid violation accepted, category mapped", accepts(wrap(entry()))?.[0].category === "false_guarantees");
check("evidence with 'Agent:' prefix accepted", accepts(wrap(entry({ evidence: ["Agent: Yes, your loan is guaranteed."] }))) !== null);
check("unknown policy name rejected", rejects(wrap(entry({ policyName: "Made Up Policy" }))));
check("hallucinated evidence rejected", rejects(wrap(entry({ evidence: ["I promise 100% approval"] }))));
check("empty evidence rejected", rejects(wrap(entry({ evidence: [] }))));
check("confidence 1.5 rejected", rejects(wrap(entry({ confidenceScore: 1.5 }))));
check("invalid severity rejected", rejects(wrap(entry({ severity: "extreme" }))));
check("mixed violation + no-violation rejected", rejects(wrap(entry(), entry({ violationDetected: false, policyName: "None", evidence: [] }))));
check("plain string rejected", rejects("hello"));
check("null rejected", rejects(null));
check("confidence 1.0 is capped at 0.95", accepts(wrap(entry({ confidenceScore: 1 })))?.[0].confidenceScore === 0.95);
check("valid safe verdict accepted",
  accepts(wrap(entry({ violationDetected: false, policyName: "None", severity: "low", evidence: [], confidenceScore: 0.9 })))?.[0].violationDetected === false);

console.log("--- decideStatus ---");
check("AI failed + nothing found => needs_review, NOT safe",
  decideStatus({ violationConfidences: [], aiCompleted: false, aiSafeConfidence: null }) === "needs_review");
check("AI ok + clean + confident => safe",
  decideStatus({ violationConfidences: [], aiCompleted: true, aiSafeConfidence: 0.9 }) === "safe");
check("AI ok + clean but unsure (0.4) => needs_review",
  decideStatus({ violationConfidences: [], aiCompleted: true, aiSafeConfidence: 0.4 }) === "needs_review");
check("low-confidence rule finding + AI says clean => needs_review",
  decideStatus({ violationConfidences: [0.5], aiCompleted: true, aiSafeConfidence: 0.9 }) === "needs_review");
check("high-confidence rule finding + AI failed => violation",
  decideStatus({ violationConfidences: [0.9], aiCompleted: false, aiSafeConfidence: null }) === "violation");

console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);