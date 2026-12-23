import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { seedPolicies } from "../config/seedPolicies";
import { Call } from "../models";
import { analyzeCall } from "../services/analysisService";
import { getOrCreateDemoOrg } from "../services/demoOrgService";
import { SAMPLE_CALLS } from "./sampleCalls";

async function main() {
  await connectDB();
  await seedPolicies();
  const demo = await getOrCreateDemoOrg(); // samples belong to the demo organization

  for (const { expected: _expected, ...sample } of SAMPLE_CALLS) {
    if (await Call.exists({ organizationId: demo._id, callId: sample.callId })) {
      console.log(`${sample.callId}: already exists, skipped`);
      continue;
    }
    await Call.create({ ...sample, organizationId: demo._id, status: "pending" });
    console.log(`${sample.callId}: created`);
  }

  const todo = await Call.find({
  $or: [{ status: "pending" }, { aiStatus: { $ne: "completed" } }],
})
  .select("_id callId")
  .lean();

for (const { _id, callId } of todo) {
  const r = await analyzeCall(_id);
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