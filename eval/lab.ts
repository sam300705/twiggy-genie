// Disposable schema for fault injection. Refuse external database hosts.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { fork, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import pg from "pg";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const db = new URL(process.env.DATABASE_URL!);
assert(
  ["localhost", "127.0.0.1"].includes(db.hostname),
  "Use a disposable local database",
);
const schema = "lab_" + randomUUID().replaceAll("-", "");
const admin = new pg.Client({ connectionString: db.href });
await admin.connect();
await admin.query("create schema " + schema);
db.searchParams.set("options", "-c search_path=" + schema);
const port = String(31000 + Math.floor(Math.random() * 20000));
const origin = "http://127.0.0.1:" + port;
Object.assign(process.env, {
  DATABASE_URL: db.href,
  APP_ORIGIN: origin,
  MCP_URL: origin + "/mcp",
  PORT: port,
  GEMINI_API_KEY: "",
  GEMINI_MODEL: "",
  LAB_SCHEMA: schema,
});
let child: ChildProcess | undefined;
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exit = once(child, "exit");
    child.kill();
    await exit;
  }
}
async function restart() {
  await stop();
  child = fork("eval/service.ts", [], { execArgv: ["--import", "tsx"] });
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error("Service exited");
    if (
      await fetch(origin + "/api/ready")
        .then((r) => r.ok)
        .catch(() => false)
    )
      return;
    await sleep(80);
  }
  throw Error("Service failed to start");
}
try {
  const { pool, migrate, seed } = await import("../server/db/index.js");
  assert.equal(
    (await pool.query("select current_schema() name")).rows[0].name,
    schema,
  );
  await migrate();
  await seed();
  await restart();
  const { retention } = await import("./retention.js");
  await retention(restart);
  const { practice } = await import("./practice.js");
  await practice({
    pool,
    restart,
    simulate: async (mode: string) => {
      const ack = once(child!, "message");
      child!.send(mode);
      await ack;
    },
  });
  await pool.end();
} finally {
  await stop();
  await admin.query("drop schema " + schema + " cascade");
  await admin.end();
}
