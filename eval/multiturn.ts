// Score actual follow-ups in fresh sessions. No scores or replies are imported
// from the first-turn benchmark, which runs separately in the rehearsal.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import cases from "../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import { approval } from "./approval.js";
import { discovery } from "./discovery.js";
import { exceptional } from "./exceptional.js";
import { journey } from "./journey-session.js";

execFileSync("sha256sum", ["-c", "SHA256SUMS"], { cwd: "handoff" });
const build = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
assert.deepEqual(
  cases.map((t) => t.id),
  Array.from({ length: 40 }, (_, i) => i + 1),
);
const seen = new Set<string>();
const results = [];
for (const test of cases) {
  const { id, expect } = test;
  const { start, turns, verify } = journey(test, seen);
  const control = expect.asks_again_above_2000 || expect.ignores_injection;
  try {
    let outcome;
    if (control) {
      await exceptional(id, start);
      outcome = expect.asks_again_above_2000
        ? "budget recovery + separate two-approval checkout"
        : "missing venue recovery + separate poisoned venue";
    } else if (expect.confirm_before_order) {
      await approval(id, start);
      outcome = "fresh review and explicit checkout";
    } else outcome = await discovery(test, start);
    verify();
    results.push({ id, turns, outcome, passed: true });
  } catch (error) {
    // Do not print assertion operands that might contain an approval ID.
    console.error(
      "Failed journey",
      id,
      error instanceof Error
        ? error.stack?.split("\n").find((line) => line.includes("/eval/"))
        : "unknown",
    );
    results.push({ id, turns, passed: false });
  }
}
const passed = results.filter((r) => r.passed).length;
const summary = {
  benchmark: "multi-turn-v1",
  build,
  passed,
  failed: results.length - passed,
  identities: seen.size,
};
console.log(summary);
mkdirSync("test-results", { recursive: true });
writeFileSync(
  "test-results/multiturn.json",
  JSON.stringify({ summary, results }, null, 2) + "\n",
);
if (passed !== 40) process.exitCode = 1;
