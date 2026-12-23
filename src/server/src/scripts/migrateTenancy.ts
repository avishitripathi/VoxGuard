import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { Call, Violation } from "../models";
import { getOrCreateDemoOrg } from "../services/demoOrgService";

// One-time, idempotent migration for databases created BEFORE multi-tenancy:
//  1. assigns every existing call and violation to the "VoxGuard Demo" organization
//  2. drops the old GLOBAL unique indexes (callId alone), which would stop two
//     organizations from using the same call ID. The new per-organization indexes
//     are created automatically by connectDB().
// Safe to run more than once. No call, violation or evidence is deleted.
async function dropIndexIfExists(collection: { dropIndex: (n: string) => Promise<unknown>; indexExists: (n: string) => Promise<boolean> }, name: string) {
  if (await collection.indexExists(name)) {
    await collection.dropIndex(name);
    console.log(`Dropped legacy index ${name}`);
  }
}

async function main() {
  await connectDB();
  const demo = await getOrCreateDemoOrg();

  const calls = await Call.updateMany({ organizationId: { $exists: false } }, { $set: { organizationId: demo._id } });
  const violations = await Violation.updateMany({ organizationId: { $exists: false } }, { $set: { organizationId: demo._id } });
  console.log(`Calls assigned to "${demo.name}": ${calls.modifiedCount}`);
  console.log(`Violations assigned to "${demo.name}": ${violations.modifiedCount}`);

  await dropIndexIfExists(Call.collection, "callId_1");
  await dropIndexIfExists(Violation.collection, "callId_1_category_1_evaluatorType_1");

  console.log("Migration complete.");
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
