// Run a committed candidate in an isolated directory and disposable DB schema.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const root = git("rev-parse", "--show-toplevel");
assert.equal(process.cwd(), root, "Start at repository root");
assert.equal(git("status", "--porcelain"), "", "Commit the candidate first");
const sha = git("rev-parse", "HEAD");
const sprint3 = process.argv.includes("--sprint3");
const extraSuites = ["frontend/approvals", "frontend/meals", "frontend/voice"];
if (sprint3) {
  const missing = extraSuites.filter(
    (file) => !git("ls-files", "--", "tests/" + file + ".mjs"),
  );
  assert(
    !missing.length,
    "Missing Sprint 3 browser suites: " + missing.join(", "),
  );
}
const db = new URL(process.env.DATABASE_URL);
assert(
  ["localhost", "127.0.0.1"].includes(db.hostname),
  "Use disposable loopback PostgreSQL",
);
for (const key of db.searchParams.keys())
  assert.equal(key, "host", "Use a plain local database URL");
const host = db.searchParams.get("host");
assert(
  !host || host.startsWith("/") || ["localhost", "127.0.0.1"].includes(host),
);
const work = mkdtempSync(join(tmpdir(), "twiggy-rehearsal-"));
console.log("Candidate", sha, "Evidence", work);
const archive = join(work, "candidate.tar");
execFileSync("git", ["archive", "-o", archive, sha]);
execFileSync("tar", ["-xf", archive, "-C", work]);
symlinkSync(join(root, "node_modules"), join(work, "node_modules"));
const port = String(32000 + Math.floor(Math.random() * 15000));
const origin = "http://127.0.0.1:" + port;
const schema = "rehearsal_" + randomUUID().replaceAll("-", "");
const admin = new pg.Client({ connectionString: db.href });
const env = {
  ...process.env,
  APP_ORIGIN: origin,
  DISCOVERY_EVIDENCE: join(work, "test-results", "discovery"),
  MCP_URL: origin + "/mcp",
  PORT: port,
  GEMINI_API_KEY: "",
  GEMINI_MODEL: "",
  GIT_DIR: git("rev-parse", "--absolute-git-dir"),
  GIT_WORK_TREE: work,
  VERCEL_GIT_COMMIT_SHA: sha,
};
const options = { cwd: work, env, stdio: "inherit" };
const passed = [];
const record = () =>
  writeFileSync(
    join(work, "checks.json"),
    JSON.stringify({ sha, passed }, null, 2),
  );
function run(command, ...args) {
  console.log("Checking", command, ...args);
  execFileSync(command, args, options);
  passed.push([command, ...args].join(" "));
  record();
}
const ts = (file, ...args) => run("node", "--import", "tsx", file, ...args);
run("npm", "run", "check");
run("npm", "test");
run("npm", "run", "build");
execFileSync("sha256sum", ["-c", "SHA256SUMS"], {
  ...options,
  cwd: join(work, "handoff"),
});
ts("scripts/audit-desserts.mjs", "--strict");
run("npm", "run", "lab");
if (sprint3) run("node", "tests/integration/meal-journey.mjs");
await admin.connect();
let child,
  created = false;
try {
  await admin.query("create schema " + schema);
  created = true;
  db.searchParams.set("options", "-c search_path=" + schema);
  env.DATABASE_URL = db.href;
  run("npm", "run", "db");
  run("npm", "run", "db");
  child = spawn(
    "node",
    ["--import", "tsx", "server/integration/index.ts"],
    options,
  );
  for (let n = 0; n < 100; n++) {
    await sleep(100);
    assert.equal(child.exitCode, null, "Server exited during startup");
    const health = await fetch(origin + "/api/ready", {
      redirect: "error",
      signal: AbortSignal.timeout(1000),
    })
      .then((r) => r.json())
      .catch(() => null);
    if (health?.ok) break;
    assert(n < 99, "Readiness timed out");
  }
  for (const file of [
    "integration/browser",
    "integration/checkout-accessibility",
    "frontend/account",
    "frontend/journey",
    "frontend/filters",
    "frontend/recovery",
    "frontend/discovery",
    ...(sprint3 ? extraSuites : []),
  ])
    run("node", "tests/" + file + ".mjs");
  run("npm", "run", "eval");
  const { summary, results } = JSON.parse(
    readFileSync(join(work, "eval/results.json")),
  );
  assert.equal(summary.build, sha);
  assert.equal(summary.identities, 40);
  assert.equal(summary.failed, 0);
  const baseline = JSON.parse(
    readFileSync(join(work, "docs/sprint-2/results.json")),
  ).results;
  assert.deepEqual(
    results.map((x) => x.id),
    baseline.map((x) => x.id),
  );
  const changes = results.flatMap((row, i) =>
    ["ids", "outcome", "trace", "revision", "gaps", "errors"]
      .filter((k) => JSON.stringify(row[k]) !== JSON.stringify(baseline[i][k]))
      .map((field) => ({ id: row.id, field })),
  );
  writeFileSync(join(work, "changes.json"), JSON.stringify(changes, null, 2));
  console.log("Changed fields vs Sprint 2", changes);
  assert(
    !results.some(
      (row, i) => baseline[i].outcome === "full" && row.outcome !== "full",
    ),
    "First-turn regression",
  );
  for (const id of [10, 20, 34])
    assert.equal(
      results.find((row) => row.id === id)?.outcome,
      "full",
      "Inventory conflict regression in case " + id,
    );
  ts("tests/integration/continuations.ts");
  ts("tests/integration/chat-recovery.ts");
  run("npm", "run", "eval:multi");
  ts(
    "scripts/audit-language.mjs",
    ...(sprint3 || process.argv.includes("--strict-language")
      ? ["--strict"]
      : []),
  );
  assert.equal(
    git("rev-parse", "HEAD"),
    sha,
    "Candidate changed during rehearsal",
  );
  console.log("Rehearsal complete", sha, work);
} finally {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill();
    await exit;
  }
  try {
    if (created) await admin.query("drop schema " + schema + " cascade");
  } finally {
    await admin.end();
  }
}
