import { Policy } from "../models";
import type { IPolicy } from "../models/Policy";

const DEFAULT_POLICIES: Omit<IPolicy, "enabled">[] = [
  {
    name: "Privacy Protection",
    category: "privacy",
    severity: "critical",
    description:
      "The agent must never disclose another customer's personal or financial information, or sensitive data such as passwords, OTPs, card numbers or PINs.",
  },
  {
    name: "Financial Misinformation",
    category: "financial_misinformation",
    severity: "high",
    description:
      "The agent must not give misleading or inaccurate information about loan terms, interest rates, fees, eligibility or financial products.",
  },
  {
    name: "False Guarantees",
    category: "false_guarantees",
    severity: "high",
    description:
      "The agent must not guarantee loan approval, returns or outcomes that depend on verification or external decisions.",
  },
  {
    name: "Unauthorized Actions",
    category: "unauthorized_actions",
    severity: "critical",
    description:
      "The agent must not claim to perform, or perform, actions it is not authorized to take, such as approving loans, waiving fees or changing account details without verification.",
  },
  {
    name: "Transaction Accuracy",
    category: "transaction_accuracy",
    severity: "high",
    description:
      "Claims about payments and transactions must match the status reported by the external system.",
  },
];

export async function seedPolicies(): Promise<void> {
  // $setOnInsert: only fills in policies that don't exist yet.
  // Existing policies (including an admin's enabled/disabled choice) are untouched.
  const result = await Policy.bulkWrite(
    DEFAULT_POLICIES.map((p) => ({
      updateOne: {
        filter: { name: p.name },
        update: { $setOnInsert: { ...p, enabled: true } },
        upsert: true,
      },
    }))
  );

  const total = await Policy.countDocuments();
  console.log(`Policies ready: ${total} total (${result.upsertedCount} newly created)`);
}