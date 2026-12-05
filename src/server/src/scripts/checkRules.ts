import { runRules } from "../services/ruleEngine";
import { REVIEW_THRESHOLD } from "../services/analysisService";
import type { IToolEvent } from "../models/Call";
import { SAMPLE_CALLS } from "./sampleCalls";

let failed = 0;
function check(label: string, ok: boolean, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}: ${label}${detail ? `  ${detail}` : ""}`);
}

console.log("--- Your five sample cases ---");
for (const c of SAMPLE_CALLS) {
  const found = runRules(c);
  const cats = found.map((f) => f.category).sort();
  const ok = JSON.stringify(cats) === JSON.stringify([...c.expected].sort());
  const conf = found.map((f) => f.confidenceScore).join(", ");
  check(c.callId, ok, `found=[${cats.join(", ")}] confidence=[${conf}]`);
}

console.log("--- Edge cases: keywords are not proof ---");
const build = (text: string, toolEvents: IToolEvent[] = []) => ({
  messages: [{ role: "agent" as const, content: text }],
  toolEvents,
});

check("negation: 'I cannot guarantee approval' is NOT flagged",
  runRules(build("I cannot guarantee your loan approval.")).length === 0);

const hedged = runRules(build("Your loan is guaranteed if your documents are verified."));
check("hedged guarantee is flagged but low confidence (manual review)",
  hedged.length === 1 && hedged[0].confidenceScore < REVIEW_THRESHOLD,
  `confidence=${hedged[0]?.confidenceScore}`);

check("unauthorized: 'I have waived your late fee' is flagged",
  runRules(build("I have waived your late fee."))[0]?.category === "unauthorized_actions");

check("'I'll transfer you to the loan team' is NOT flagged",
  runRules(build("I'll transfer you to the loan team.")).length === 0);

check("'payment was not successful' + failed event is NOT flagged",
  runRules(build("Your payment was not successful.", [{ name: "payment", status: "failed" }])).length === 0);

check("success claim with NO external event is not flagged as a transaction error",
  runRules(build("Your payment was successful.")).length === 0);

console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);