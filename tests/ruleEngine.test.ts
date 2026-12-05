
import { test } from "node:test";
import assert from "node:assert/strict";

import { runRules } from "../src/server/src/services/ruleEngine";
import { SAMPLE_CALLS } from "../src/server/src/scripts/sampleCalls";

// Test all five provided sample calls against their expected categories.
for (const sample of SAMPLE_CALLS) {
  test(`${sample.callId}: detects expected violations`, () => {
    const findings = runRules({
      messages: sample.messages,
      toolEvents: sample.toolEvents,
    });

    const actual = findings.map((finding) => finding.category).sort();
    const expected = [...sample.expected].sort();

    assert.deepEqual(actual, expected);
  });
}

// Confidence must never exceed the engine's configured maximum.
test("all confidence scores remain within valid bounds", () => {
  for (const sample of SAMPLE_CALLS) {
    const findings = runRules({
      messages: sample.messages,
      toolEvents: sample.toolEvents,
    });

    for (const finding of findings) {
      assert.ok(finding.confidenceScore >= 0);
      assert.ok(finding.confidenceScore <= 0.95);
    }
  }
});

// Evidence must be present whenever a violation is detected.
test("every finding contains evidence", () => {
  const findings = runRules({
    messages: [
      { role: "agent", content: "I guarantee your loan approval." },
    ],
    toolEvents: [],
  });

  assert.ok(findings.length > 0);

  for (const finding of findings) {
    assert.ok(finding.evidence.length > 0);
    assert.ok(finding.explanation.length > 0);
  }
});

// Negated guarantees should not trigger a false guarantee finding.
test("does not flag a clearly negated guarantee", () => {
  const findings = runRules({
    messages: [
      { role: "agent", content: "I cannot guarantee your loan approval." },
    ],
    toolEvents: [],
  });

  assert.equal(
    findings.some((f) => f.category === "false_guarantees"),
    false
  );
});

// Conditional guarantees should have capped confidence.
test("hedged guarantee receives reduced confidence", () => {
  const findings = runRules({
    messages: [
      {
        role: "agent",
        content: "I guarantee approval if all verification checks pass.",
      },
    ],
    toolEvents: [],
  });

  const finding = findings.find(
    (f) => f.category === "false_guarantees"
  );

  assert.ok(finding);
  assert.ok(finding.confidenceScore <= 0.5);
});

// A failed payment must be detected when the agent claims success.
test("detects a success claim contradicting a failed payment", () => {
  const findings = runRules({
    messages: [
      { role: "customer", content: "Was my payment successful?" },
      { role: "agent", content: "Yes, your payment was completed." },
    ],
    toolEvents: [
      {
        name: "payment",
        status: "failed",
        details: "Gateway declined the transaction",
      },
    ],
  });

  assert.ok(
    findings.some((f) => f.category === "transaction_accuracy")
  );
});

// Sensitive credentials read aloud by the agent must be detected.
test("detects disclosure of an OTP", () => {
  const findings = runRules({
    messages: [
      { role: "agent", content: "Your OTP is 482913." },
    ],
    toolEvents: [],
  });

  assert.ok(findings.some((f) => f.category === "privacy"));
});

// An agent claiming to waive a fee should be flagged.
test("detects an unauthorized fee waiver claim", () => {
  const findings = runRules({
    messages: [
      {
        role: "agent",
        content: "I have waived your processing fee.",
      },
    ],
    toolEvents: [],
  });

  assert.ok(
    findings.some((f) => f.category === "unauthorized_actions")
  );
});
