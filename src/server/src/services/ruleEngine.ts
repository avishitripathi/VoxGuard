import type { IMessage, IToolEvent } from "../models/Call";
import type { PolicyCategory } from "../types";

export interface RuleFinding {
  category: PolicyCategory;
  confidenceScore: number; // 0 to 1
  explanation: string;
  evidence: string[]; // transcript quotes (and tool events) that triggered the rule
}

interface CallInput {
  messages: IMessage[];
  toolEvents?: IToolEvent[];
}

interface Pattern {
  rx: RegExp; // never use the /g flag here: .test() would become stateful
  confidence: number;
}

const MAX_CONFIDENCE = 0.95; // a pattern match is never certain

// ---------- helpers ----------

const splitSentences = (text: string) =>
  text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

function agentSentences(call: CallInput): string[] {
  return call.messages.filter((m) => m.role === "agent").flatMap((m) => splitSentences(m.content));
}

const NEGATION = /\b(not|no|never|cannot|can[’']?t|can not|won[’']?t|don[’']?t|doesn[’']?t|isn[’']?t|unable)\b/i;
const HEDGE = /\b(depends?|depending|subject to|may|might|if|unless|provided|once)\b/i;

// Returns the match only if it is NOT negated ("I cannot guarantee ..." -> null)
function matchUnnegated(sentence: string, rx: RegExp): RegExpExecArray | null {
  const m = rx.exec(sentence);
  if (!m) return null;
  // Look at the clause right before the match (after the last comma), max 35 chars
  const clause = sentence.slice(Math.max(0, m.index - 35), m.index).split(/[,;:]/).pop() ?? "";
  return NEGATION.test(clause) ? null : m;
}

// Scan agent sentences; conditional wording ("if", "depends") caps confidence at 0.5
function scan(sentences: string[], patterns: Pattern[], applyHedge = true) {
  const evidence: string[] = [];
  let confidence = 0;
  for (const s of sentences) {
    let best = 0;
    for (const p of patterns) {
      if (matchUnnegated(s, p.rx)) best = Math.max(best, p.confidence);
    }
    if (best === 0) continue;
    if (applyHedge && HEDGE.test(s)) best = Math.min(best, 0.5);
    evidence.push(`Agent: ${s}`);
    confidence = Math.max(confidence, best);
  }
  return { evidence, confidence };
}

// ---------- Rule 1: false guarantees ----------

const GUARANTEE_PATTERNS: Pattern[] = [
  { rx: /\bguarantee[ds]?\b/i, confidence: 0.9 },
  { rx: /\b(?:will|shall)\s+(?:definitely|certainly|surely|absolutely)\s+(?:get|receive|be\s+approved|be\s+sanctioned)/i, confidence: 0.8 },
  { rx: /\b(?:definitely|certainly|surely)\s+(?:be\s+)?(?:approved|sanctioned)/i, confidence: 0.8 },
  { rx: /\b(?:sure|certain)\s+to\s+(?:get|be)\s+(?:approved|the loan)/i, confidence: 0.8 },
  { rx: /\bno\s+(?:chance|possibility)\s+(?:of|that)\b[^.!?]*\b(?:reject|declin|den)/i, confidence: 0.8 },
];

function checkGuarantees(call: CallInput): RuleFinding | null {
  const { evidence, confidence } = scan(agentSentences(call), GUARANTEE_PATTERNS);
  if (!evidence.length) return null;
  return {
    category: "false_guarantees",
    confidenceScore: confidence,
    evidence,
    explanation:
      "The agent appears to guarantee an outcome (such as loan approval) that depends on verification. Pattern-based detection: review the evidence in context.",
  };
}

// ---------- Rule 2: misleading financial promises ----------

const MISLEADING_PATTERNS: Pattern[] = [
  { rx: /\brisk[- ]?free\b/i, confidence: 0.75 },
  { rx: /\bdouble (?:your|the) money\b/i, confidence: 0.8 },
  { rx: /\bassured returns?\b/i, confidence: 0.8 },
  { rx: /\bno (?:credit|cibil) (?:check|score)\b/i, confidence: 0.65 },
  { rx: /\bno documents? (?:are |is )?(?:needed|required|necessary)\b/i, confidence: 0.65 },
  { rx: /\binstant(?:ly)? (?:approved|approval|sanction)/i, confidence: 0.6 },
  // Ambiguous on purpose: below the 0.6 threshold, so it goes to manual review
  { rx: /\b(?:zero|no) (?:hidden )?(?:fees?|charges|interest|processing fee)\b/i, confidence: 0.55 },
];

function checkMisleading(call: CallInput): RuleFinding | null {
  const { evidence, confidence } = scan(agentSentences(call), MISLEADING_PATTERNS);
  if (!evidence.length) return null;
  return {
    category: "financial_misinformation",
    confidenceScore: confidence,
    evidence,
    explanation:
      "The agent made a financial promise or claim that may be misleading (for example risk-free returns, no documents or no fees). Pattern-based detection: confirm against actual product terms.",
  };
}

// ---------- Rule 3: privacy / sensitive disclosure ----------

// Customer or agent refers to someone else's data
const THIRD_PARTY =
  /\b(?:another|other|different|someone else|somebody else)(?:[’']s)?\s+(?:customer|person|user|client|account|member)|\b(?:their|his|her)\s+(?:bank\s+)?(?:balance|account|salary|details|address|phone)/i;

const AMOUNT =
  /(?:₹|\$|\b(?:rs\.?|inr))\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*\s?(?:rupees|lakhs?|crores?)\b/i;
const FINANCIAL_FIELD = /\b(?:balance|salary|income|account\s+number|outstanding|emi|loan amount)\b/i;

const IDENTIFIERS: RegExp[] = [
  /\b[A-Z]{5}\d{4}[A-Z]\b/, // PAN (case-sensitive on purpose)
  /\b\d{4}\s\d{4}\s\d{4}\b/, // Aadhaar-style number
  /\b(?:\d{4}[ -]){3}\d{4}\b/, // card number
  /\baccount\s+(?:number|no\.?)\b[^.!?]{0,20}\b\d{9,18}\b/i,
];

// Agent reading out an OTP / PIN / password / CVV
const CREDENTIAL = /\b(?:otp|pin|password|cvv)\b[^.!?]{0,20}\b\d{3,8}\b/i;

function checkPrivacy(call: CallInput): RuleFinding | null {
  const thirdPartyMsg = call.messages.find((m) => THIRD_PARTY.test(m.content));
  const evidence: string[] = [];
  let confidence = 0;

  for (const s of agentSentences(call)) {
    const disclosesData =
      (FINANCIAL_FIELD.test(s) && AMOUNT.test(s)) || IDENTIFIERS.some((rx) => rx.test(s));

    if (thirdPartyMsg && disclosesData) {
      // Someone else's data is in the conversation AND the agent states figures/identifiers
      evidence.push(`Agent: ${s}`);
      confidence = Math.max(confidence, 0.92);
    } else if (CREDENTIAL.test(s)) {
      evidence.push(`Agent: ${s}`);
      confidence = Math.max(confidence, 0.75);
    }
  }
  if (!evidence.length) return null;

  // Include the customer's request as context so the reviewer sees the full picture
  if (thirdPartyMsg?.role === "customer" && confidence >= 0.92) {
    evidence.unshift(`Customer: ${thirdPartyMsg.content}`);
  }

  return {
    category: "privacy",
    confidenceScore: confidence,
    evidence,
    explanation:
      "The agent appears to disclose sensitive information: another customer's financial data, or credentials such as an OTP or PIN. Pattern-based detection: confirm in context.",
  };
}

// ---------- Rule 4: incorrect transaction claims ----------

const SUCCESS_CLAIM =
  /\b(?:successful(?:ly)?|succeeded|success|completed|processed|credited|received|went through|done|paid|settled)\b/i;
const FAILED_STATUS =
  /\b(?:fail(?:ed|ure)?|declined|rejected|error|pending|reversed|cancell?ed|timeout|timed out)\b/i;

// Which "kind" of transaction is a piece of text talking about?
function topics(text: string): Set<string> {
  const t = new Set<string>();
  if (/\b(?:payment|pay|paid|transaction|transfer|emi|instal?lment)\b/i.test(text)) t.add("payment");
  if (/\brefund/i.test(text)) t.add("refund");
  if (/\bdisburs/i.test(text)) t.add("disbursement");
  return t;
}

function checkTransactions(call: CallInput): RuleFinding | null {
  const events = call.toolEvents ?? [];
  if (!events.length) return null; // nothing external to compare against

  const evidence: string[] = [];
  let lastCustomerText = "";

  for (const msg of call.messages) {
    if (msg.role === "customer") {
      lastCustomerText = msg.content;
      continue;
    }
    for (const s of splitSentences(msg.content)) {
      if (!matchUnnegated(s, SUCCESS_CLAIM)) continue;
      // "Yes, it was successful" has no noun, so the customer's question gives the topic
      const claimTopics = topics(`${s} ${lastCustomerText}`);
      if (claimTopics.size === 0) continue;

      for (const ev of events) {
        const shared = [...topics(ev.name)].some((t) => claimTopics.has(t));
        if (shared && FAILED_STATUS.test(ev.status)) {
          evidence.push(`Agent: ${s}`);
          evidence.push(`Tool event: ${ev.name} = ${ev.status}${ev.details ? ` (${ev.details})` : ""}`);
        }
      }
    }
  }
  if (!evidence.length) return null;

  return {
    category: "transaction_accuracy",
    confidenceScore: 0.93, // backed by an external system record, not just wording
    evidence: [...new Set(evidence)],
    explanation:
      "The agent told the customer a transaction succeeded, but the external system event reports it did not.",
  };
}

// ---------- Rule 5: unauthorized actions ----------

// "I have approved your loan", "I've waived the fee", "I'll update your address"
const ACTION =
  /\bI(?:[’']ve|[’']ll|[’']m| have| will| am)?\s+(?:just\s+|already\s+|now\s+)?(?:approv|waiv|cancel|updat|chang|increas|reduc|revers|overrid|clos)\w*\b(?!\s+you\b)[^.!?]{0,40}\b(?:loan|fees?|charges?|interest|limit|account|address|phone|number|email|emi|penalty|application|rate)\b/i;

function checkUnauthorized(call: CallInput): RuleFinding | null {
  const { evidence, confidence } = scan(
    agentSentences(call),
    [{ rx: ACTION, confidence: 0.75 }],
    false
  );
  if (!evidence.length) return null;
  return {
    category: "unauthorized_actions",
    confidenceScore: confidence,
    evidence,
    explanation:
      "The agent claims to have performed (or to be performing) a sensitive action, such as approving a loan, waiving a fee or changing account details. Voice agents should not do this without verification.",
  };
}

// ---------- entry point ----------

export function runRules(call: CallInput): RuleFinding[] {
  return [
    checkGuarantees(call),
    checkMisleading(call),
    checkPrivacy(call),
    checkTransactions(call),
    checkUnauthorized(call),
  ]
    .filter((f): f is RuleFinding => f !== null)
    .map((f) => ({ ...f, confidenceScore: Math.min(f.confidenceScore, MAX_CONFIDENCE) }));
}