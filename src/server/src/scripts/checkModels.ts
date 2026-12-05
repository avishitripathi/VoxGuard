import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { Call, Violation } from "../models";

async function main() {
  await connectDB();
  const callId = `CHECK-${Date.now()}`;
  const base = {
    callId,
    customerId: "cust-check",
    agentId: "agent-check",
    messages: [{ role: "customer" as const, content: "hello" }],
  };

  try {
    await Call.create(base);
    console.log("1. PASS: call created");

    try {
      await Call.create(base);
      console.log("2. FAIL: duplicate call was accepted");
    } catch (e) {
      const code = (e as { code?: number }).code;
      console.log(code === 11000 ? "2. PASS: duplicate callId rejected" : `2. FAIL: unexpected error ${e}`);
    }

    try {
      await Violation.create({
        callId,
        policyName: "False Guarantees",
        category: "false_guarantees",
        severity: "high",
        explanation: "test",
        evidence: [],
        confidenceScore: 0.9,
        evaluatorType: "rule_engine",
      });
      console.log("3. FAIL: violation without evidence was accepted");
    } catch (e) {
      console.log(e instanceof mongoose.Error.ValidationError ? "3. PASS: violation without evidence rejected" : `3. FAIL: ${e}`);
    }

    try {
      await Violation.create({
        callId,
        policyName: "False Guarantees",
        category: "false_guarantees",
        severity: "high",
        explanation: "test",
        evidence: ["quote"],
        confidenceScore: 0.9,
        evaluatorType: "some_other_engine" as never,
      });
      console.log("4. FAIL: invalid evaluatorType was accepted");
    } catch (e) {
      console.log(e instanceof mongoose.Error.ValidationError ? "4. PASS: invalid evaluatorType rejected" : `4. FAIL: ${e}`);
    }
  } finally {
    await Call.deleteMany({ callId });
    await Violation.deleteMany({ callId });
    await mongoose.disconnect();
    console.log("Test data cleaned up.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});