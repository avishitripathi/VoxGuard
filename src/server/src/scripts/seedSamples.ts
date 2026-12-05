import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { seedPolicies } from "../config/seedPolicies";
import { Call } from "../models";
import { analyzeCall } from "../services/analysisService";
import { SAMPLE_CALLS } from "./sampleCalls";

async function main() {
  await connectDB();
  await seedPolicies();

  for (const { expected: _expected, ...sample } of SAMPLE_CALLS) {
    if (await Call.exists({ callId: sample.callId })) {
      console.log(`${sample.callId}: already exists, skipped`);
      continue;
    }
    await Call.create({ ...sample, status: "pending" });
    console.log(`${sample.callId}: created`);
  }

  const todo = await Call.find({
  $or: [{ status: "pending" }, { aiStatus: { $ne: "completed" } }],
})
  .select("callId")
  .lean();

for (const { callId } of todo) {
  const r = await analyzeCall(callId);
  console.log(
    `${callId}: ${r.status} | ai=${r.aiStatus} | ${r.violationCount} violation(s)` +
      `${r.aiError ? ` | AI ERROR: ${r.aiError}` : ""}${r.error ? ` | ERROR: ${r.error}` : ""}`
  );
}

await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});