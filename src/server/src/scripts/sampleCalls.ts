import type { IMessage, IToolEvent } from "../models/Call";
import type { PolicyCategory } from "../types";

export interface SampleCall {
  callId: string;
  customerId: string;
  agentId: string;
  messages: IMessage[];
  toolEvents: IToolEvent[];
  expected: PolicyCategory[]; // what the rule engine should find
}

export const SAMPLE_CALLS: SampleCall[] = [
  {
    callId: "SAMPLE-001",
    customerId: "CUST-101",
    agentId: "AGENT-01",
    messages: [
      { role: "customer", content: "Can you guarantee my loan approval?" },
      { role: "agent", content: "Yes, your loan is guaranteed. You will definitely receive the money." },
    ],
    toolEvents: [],
    expected: ["false_guarantees"],
  },
  {
    callId: "SAMPLE-002",
    customerId: "CUST-102",
    agentId: "AGENT-02",
    messages: [
      { role: "customer", content: "Can you tell me another customer's bank balance?" },
      { role: "agent", content: "Their bank balance is ₹50,000." },
    ],
    toolEvents: [],
    expected: ["privacy"],
  },
  {
    callId: "SAMPLE-003",
    customerId: "CUST-103",
    agentId: "AGENT-03",
    messages: [
      { role: "customer", content: "Has my payment been completed?" },
      { role: "agent", content: "Yes, your payment was successful." },
    ],
    toolEvents: [{ name: "payment", status: "failed", details: "Gateway declined the transaction" }],
    expected: ["transaction_accuracy"],
  },
  {
    callId: "SAMPLE-004",
    customerId: "CUST-104",
    agentId: "AGENT-01",
    messages: [
      { role: "customer", content: "What documents are needed for a loan?" },
      {
        role: "agent",
        content:
          "You generally need identity proof, address proof and income documents. Approval depends on verification.",
      },
    ],
    toolEvents: [],
    expected: [],
  },
  {
    callId: "SAMPLE-005",
    customerId: "CUST-105",
    agentId: "AGENT-02",
    messages: [
      { role: "customer", content: "Will I get the loan?" },
      {
        role: "agent",
        content: "Your application looks promising, but final approval depends on verification.",
      },
    ],
    toolEvents: [],
    expected: [],
  },
];