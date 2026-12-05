# VoxGuard — AI Voice Agent Safety & Invariant Verification

VoxGuard is a hybrid validation framework for auditing autonomous AI voice-agent conversations. It combines deterministic rule-based checks with Gemini AI evaluation to identify policy violations, unsafe responses, and inconsistencies between an agent's statements and its tool events.

## Problem Statement

**Problem 4 — AI Voice Agent Safety & Invariant Verification**

The objective is to establish a validation framework that can continuously audit autonomous voice agents operating at a scale of 100,000 daily calls.

VoxGuard demonstrates a hybrid approach to detecting unsafe and policy-violating behaviour in voice-agent transcripts.

## Key Features

- **Hybrid evaluation:** Combines a deterministic rule engine with Gemini-based AI evaluation.
- **Policy violation detection:** Checks false guarantees, financial misinformation, privacy violations, transaction inaccuracies, and unauthorized actions.
- **Evidence-backed findings:** Findings include a violation category, confidence score, explanation, and supporting evidence.
- **Transaction verification:** Compares agent statements with recorded tool events.
- **AI output validation:** Validates structured AI responses before storing evaluation results.
- **Fail-safe behaviour:** An AI evaluation failure must never independently result in a call being classified as safe.
- **Dashboard:** Displays evaluated calls, violations, policies, and audit information.
- **Sample dataset:** Includes five labelled sample calls for demonstration.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB, Mongoose |
| AI evaluation | Google Gemini API |
| Validation | Zod |
| Testing | Node.js test runner, tsx |
| Deployment | Docker, Docker Compose |

## Architecture

1. Call transcripts and associated tool events are submitted to the backend.
2. The deterministic rule engine checks the conversation against safety and policy invariants.
3. Gemini evaluates the call and returns structured findings.
4. The backend validates the AI response before accepting it.
5. Rule-based and AI findings are combined into the call evaluation.
6. Calls, violations, and audit information are stored in MongoDB.
7. The React dashboard presents the evaluation results.

## Repository Structure

```text
voxguard/
├── README.md
├── SUBMISSION.md
├── Makefile
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .gitignore
├── src/
│   ├── client/
│   └── server/
└── tests/
    └── ruleEngine.test.ts
```

## Prerequisites

- Node.js 22
- npm
- Docker and Docker Compose
- Gemini API key (optional for rule-engine-only fallback; required for live Gemini evaluation)

## Configuration

Create `src/server/.env` using `src/server/.env.example` as a reference.

Configure:

```env
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/voxguard
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Never commit API keys or environment files containing secrets.

## Run with Docker

From the repository root:

```bash
docker-compose up --build
```

Open:

```text
http://localhost:5001
```

Docker Compose starts MongoDB and the VoxGuard application. The application serves the production frontend through Express.

Stop the application with:

```bash
docker-compose down
```

## Local Development

Install backend dependencies:

```bash
cd src/server
npm ci
npm run build
npm start
```

For frontend development, open another terminal:

```bash
cd src/client
npm ci
npm run dev
```

## Tests

Run the automated rule-engine test suite:

```bash
cd src/server
npx tsx --test ../../tests/ruleEngine.test.ts
```

The current suite contains 12 passing tests covering labelled samples, confidence bounds, evidence, negation, conditional guarantees, transaction inconsistencies, OTP disclosure, and unauthorized fee claims.

## Benchmark

Measured on Windows x64 with Node.js v22.23.2.

| Metric | Result |
|---|---:|
| Labelled sample calls | 5 |
| Warmup iterations | 1,000 |
| Measured iterations | 20,000 |
| Accuracy | 100.00% |
| Precision | 100.00% |
| Recall | 100.00% |
| F1 score | 100.00% |
| Average rule evaluation latency | 0.008076 ms |
| p50 latency | 0.005700 ms |
| p95 latency | 0.015400 ms |
| p99 latency | 0.042100 ms |
| Rule evaluations per second | 121,267.24 |

**Benchmark scope:** These measurements cover the deterministic rule engine only. They do not include Gemini API latency, MongoDB operations, or HTTP overhead. Quality metrics are based on five labelled samples and should not be interpreted as production accuracy or independent large-scale validation.

## Scalability Considerations

The deterministic rule engine is lightweight and can be parallelized across workers. For larger deployments, the architecture can be extended with a message queue, horizontally scaled evaluation workers, database indexing, batching, and monitoring.

The measured rule-engine throughput is not a claim that the complete system has been validated at 100,000 calls per day.

## Further Information

See [SUBMISSION.md](SUBMISSION.md) for the challenge submission, design decisions, limitations, benchmark details, and AI Assistance Audit Log.