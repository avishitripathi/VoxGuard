
import { performance } from "node:perf_hooks";
import { runRules } from "../services/ruleEngine";
import { SAMPLE_CALLS } from "./sampleCalls";

const CATEGORIES = [
  "false_guarantees",
  "financial_misinformation",
  "privacy",
  "transaction_accuracy",
  "unauthorized_actions",
] as const;

const ITERATIONS = 20_000;
const WARMUP_ITERATIONS = 1_000;

function percentile(sorted: number[], p: number): number {
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

// 1. Measure classification quality on labelled samples.
let tp = 0;
let fp = 0;
let fn = 0;
let tn = 0;

for (const sample of SAMPLE_CALLS) {
  const findings = runRules({
    messages: sample.messages,
    toolEvents: sample.toolEvents,
  });

  const actual = new Set(findings.map((f) => f.category));
  const expected = new Set(sample.expected);

  for (const category of CATEGORIES) {
    const predicted = actual.has(category);
    const labelled = expected.has(category);

    if (predicted && labelled) tp++;
    else if (predicted && !labelled) fp++;
    else if (!predicted && labelled) fn++;
    else tn++;
  }
}

const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
const f1 =
  precision + recall === 0
    ? 0
    : (2 * precision * recall) / (precision + recall);

const accuracy = (tp + tn) / (tp + fp + fn + tn);

// 2. Prepare benchmark inputs.
const inputs = SAMPLE_CALLS.map((sample) => ({
  messages: sample.messages,
  toolEvents: sample.toolEvents,
}));

// Warm up the rule engine.
for (let i = 0; i < WARMUP_ITERATIONS; i++) {
  runRules(inputs[i % inputs.length]);
}

// Measure individual execution latency.
const latencies: number[] = [];
const benchmarkStart = performance.now();

for (let i = 0; i < ITERATIONS; i++) {
  const start = performance.now();

  runRules(inputs[i % inputs.length]);

  latencies.push(performance.now() - start);
}

const benchmarkEnd = performance.now();
const totalMs = benchmarkEnd - benchmarkStart;

latencies.sort((a, b) => a - b);

const averageMs =
  latencies.reduce((sum, value) => sum + value, 0) / latencies.length;

const throughput = ITERATIONS / (totalMs / 1000);

// 3. Print reproducible benchmark results.
console.log("\n========== VOXGUARD BENCHMARK ==========");

console.log("\nEnvironment:");
console.log(`Node.js: ${process.version}`);
console.log(`Platform: ${process.platform}`);
console.log(`Architecture: ${process.arch}`);
console.log(`Sample calls: ${SAMPLE_CALLS.length}`);
console.log(`Warmup iterations: ${WARMUP_ITERATIONS}`);
console.log(`Measured iterations: ${ITERATIONS}`);

console.log("\nDetection quality:");
console.log(`TP: ${tp} | FP: ${fp} | FN: ${fn} | TN: ${tn}`);
console.log(`Accuracy:  ${(accuracy * 100).toFixed(2)}%`);
console.log(`Precision: ${(precision * 100).toFixed(2)}%`);
console.log(`Recall:    ${(recall * 100).toFixed(2)}%`);
console.log(`F1 score:  ${(f1 * 100).toFixed(2)}%`);

console.log("\nRule engine performance:");
console.log(`Total time: ${totalMs.toFixed(2)} ms`);
console.log(`Average:    ${averageMs.toFixed(6)} ms`);
console.log(`p50:        ${percentile(latencies, 50).toFixed(6)} ms`);
console.log(`p95:        ${percentile(latencies, 95).toFixed(6)} ms`);
console.log(`p99:        ${percentile(latencies, 99).toFixed(6)} ms`);
console.log(`Throughput: ${throughput.toFixed(2)} evaluations/second`);

console.log("\nNote: These measurements cover the deterministic rule engine");
console.log("only, not Gemini API latency, MongoDB operations or HTTP overhead.");
console.log("The quality metrics use five labelled sample calls and are not");
console.log("a substitute for a large independent evaluation dataset.");

console.log("\n========== BENCHMARK COMPLETE ==========\n");
