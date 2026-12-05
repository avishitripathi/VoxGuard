# Problem 4 – AI Voice Agent Safety & Invariant Verification

**Candidate Name:** Avishi Tripathi

**Institution & Roll Identifier:** VIT Bhopal University | 23BCE11360

**GitHub Repository Link:**  
https://github.com/avishitripathi/VoxGuard

**Target Commit Hash:**  
`c3805f959a5af0135cc37a5f01781e86b2e14b07`

## 1. Problem Definition

Autonomous voice agents can make misleading financial promises, disclose sensitive customer information, misrepresent transaction outcomes, or perform unauthorized actions. At a scale of 100,000 daily calls, manual auditing becomes inefficient and inconsistent.

VoxGuard provides an automated validation framework that evaluates voice-agent conversations against configurable safety policies using deterministic rules and AI-assisted evaluation.

## 2. Solution Approach with Use Case

1. Calls containing customer-agent conversations and tool events enter the system.
2. A deterministic rule engine checks five categories: false guarantees, financial misinformation, privacy violations, transaction inaccuracies, and unauthorized actions.
3. Gemini independently evaluates the conversation and returns structured evaluation results.
4. AI responses are validated before persistence.
5. The system combines evaluation results and confidence scores to classify calls as safe, violations, or requiring manual review.
6. Reviewers use the dashboard to inspect calls, evidence, violations, and policy information.

The hybrid approach combines predictable rule-based detection with contextual AI analysis. AI-only evaluation was avoided because model failures and inconsistent outputs must not result in false safety classifications.

## 3. User Interface Design

The React dashboard provides call monitoring, safety classifications, violation details, AI evaluation status, policy management, and evidence for flagged calls. It enables reviewers to inspect individual calls and understand why they were flagged.

## 4. System Architecture & Technical Approach

- **Frontend:** React, TypeScript, Vite, and Tailwind CSS.
- **Backend:** Node.js, Express, and TypeScript.
- **Database:** MongoDB with Mongoose models and indexed records.
- **AI:** Google Gemini API with structured JSON evaluation and schema validation.
- **Validation:** Deterministic rules, contextual evidence extraction, and confidence scoring.

The rule engine evaluates agent messages and relevant external tool events. Findings contain a policy category, confidence score, explanation, and supporting evidence. MongoDB persists calls, violations, policies, and audit information.

## 5. Invariants, Concurrency & Edge Conditions

- AI evaluation failure must never independently produce a safe classification.
- AI output must pass schema validation before being accepted.
- Confidence scores are bounded between 0 and 0.95.
- Detected violations must include supporting evidence.
- Transaction success claims are checked against external tool-event status.
- Negated guarantees and conditional language receive special handling.
- Duplicate sample insertion is prevented through call identifiers and database uniqueness constraints.

The automated rule-engine suite contains 12 passing tests covering sample calls, confidence limits, evidence, negation, conditional statements, failed transactions, OTP disclosure, and unauthorized actions.

## 6. Empirical Benchmarks & Performance Metrics

**Benchmark environment:**
- Node.js: v22.23.2
- Platform: Windows x64
- Labelled sample calls: 5
- Warmup iterations: 1,000
- Measured iterations: 20,000

**Measured detection quality:**

| Metric | Result |
|---|---:|
| True Positives | 3 |
| False Positives | 0 |
| False Negatives | 0 |
| True Negatives | 22 |
| Accuracy | 100.00% |
| Precision | 100.00% |
| Recall | 100.00% |
| F1 Score | 100.00% |

**Rule-engine performance:**

| Metric | Result |
|---|---:|
| Total execution time | 164.92 ms |
| Average latency | 0.008076 ms |
| p50 latency | 0.005700 ms |
| p95 latency | 0.015400 ms |
| p99 latency | 0.042100 ms |
| Throughput | 121,267.24 evaluations/second |

These measurements cover the deterministic rule engine only, excluding Gemini API latency, MongoDB operations, and HTTP overhead. Detection-quality metrics are based on five labelled calls and do not establish production-level accuracy or generalization.

## 7. Trade-Off Analysis & Scalability Limits

Regex-based rules provide low-cost, predictable detection but cannot fully understand conversational context. Gemini improves contextual evaluation but introduces API latency, cost, rate limits, and external dependency risk.

MongoDB supports persistent audit records and indexed retrieval. At higher workloads, the synchronous evaluation pipeline could become a bottleneck. Proposed improvements include a message queue, horizontally scaled evaluation workers, bounded retries, caching of policy configuration, and separate ingestion and evaluation services.

The current implementation is a working prototype. Production capacity for 100,000 daily calls requires further end-to-end load testing and deployment validation. The rule-engine benchmark alone does not establish that capacity.

## 8. AI Assistance Audit Log

**Tools used:** ChatGPT for development guidance, debugging, and test design; Google Gemini API for runtime call evaluation.

**Flawed AI-generated suggestion:** An earlier development suggestion introduced `"type": "module"` into the backend package configuration without accounting for the existing TypeScript Node16 module configuration. This caused module-configuration errors.

**Diagnosis and fix:** The incompatible package setting was reverted. The existing TypeScript module configuration was retained, and the backend was recompiled using `npx tsc --noEmit` and `npm run build`.

AI-generated code and recommendations were verified through compilation, execution, and tests rather than accepted without validation.