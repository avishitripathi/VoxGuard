import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { seedPolicies } from "../config/seedPolicies";
import { Policy } from "../models";
import { evaluateWithGemini } from "../services/geminiEvaluator";
import { SAMPLE_CALLS } from "./sampleCalls";

async function main() {
  await connectDB();
  await seedPolicies();
  const policies = await Policy.find({ enabled: true }).lean();

  for (const c of SAMPLE_CALLS) {
    const expected = c.expected.length ? c.expected.join(", ") : "no violation";
    try {
      const evals = await evaluateWithGemini(c, policies);
      const got = evals
        .map((e) => (e.violationDetected ? `${e.category} (${e.confidenceScore})` : `none (${e.confidenceScore})`))
        .join(", ");
      console.log(`${c.callId}: expected [${expected}] -> Gemini [${got}]`);
      for (const e of evals) console.log(`    ${e.explanation}`);
    } catch (err) {
      console.log(`${c.callId}: EVALUATION FAILED: ${err instanceof Error ? err.message : err}`);
    }
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});