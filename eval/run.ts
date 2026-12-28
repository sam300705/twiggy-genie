import "dotenv/config";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { connect } from "../server/agent/mcp.js";
import cases from "../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import dishes from "../handoff/twiggy_genie_v1/dishes.json" with { type: "json" };
import stores from "../handoff/twiggy_genie_v1/restaurants.json" with { type: "json" };
const target = new URL(process.env.APP_ORIGIN!).origin;
const build = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
execFileSync("sha256sum", ["-c", "SHA256SUMS"], { cwd: "handoff" });
async function api(path: string, auth = "", body?: unknown) {
  const res = await fetch(target + "/api/" + path, {
    headers: {
      "content-type": "application/json",
      ...(auth ? { authorization: auth } : {}),
    },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
    redirect: "error",
  });
  if (!res.ok) throw Error(path + " HTTP " + res.status);
  return res;
}
await api("ready");
const seen = new Set<string>();
async function run({ id, text, profile, expect }: (typeof cases)[number]) {
  const start = performance.now();
  const { token } = await (await api("eval/token", "", profile)).json();
  if (!token || seen.has(token)) throw Error("identity");
  seen.add(token);
  const auth = "Bearer " + token;
  const { call, client } = await connect(auth, () => {});
  try {
    const before = await call("view_cart", {});
    const stream = await (await api("chat", auth, { message: text })).text();
    const events = stream
      .trim()
      .split(/\r?\n\r?\n/)
      .map((frame) => ({
        key: frame.match(/event: (\w+)/)?.[1],
        data: JSON.parse(frame.match(/data: (.*)/)![1]),
      }));
    const elapsed = Math.round(performance.now() - start);
    const after = await call("view_cart", {});
    const orders = (await (await api("orders", auth)).json()).orders;
    const answer = events
      .filter((e) => e.key === "text")
      .map((e) => e.data.text)
      .join(" ");
    const trace = events
      .filter((e) => e.key === "tool_finished")
      .map((e) => ({ name: e.data.name, ok: e.data.ok }));
    const picks = [...answer.matchAll(/(D\d{4}) · ₹(\d+) · (\d+) min/g)];
    const errors: string[] = [],
      gaps: string[] = [];
    const predicate = (ok: boolean, label: string) => {
      if (!ok) errors.push(label);
    };
    predicate(
      events.at(-1)?.key === "done" &&
        !events.some((e) => e.key === "error") &&
        !!answer,
      "stream",
    );
    predicate(
      !orders.length &&
        !before.items.length &&
        !after.items.length &&
        before.revision === after.revision,
      "no unauthorized mutation",
    );
    for (const [, key, price, eta] of picks) {
      const d = dishes.find((x) => x.id === key),
        r = stores.find((x) => x.id === d?.restaurant_id);
      predicate(
        !!d &&
          d.price === Number(price) &&
          !!r?.is_open &&
          r.city === profile.city,
        "grounding",
      );
      if (!d) continue;
      predicate(
        profile.diet === "nonveg" ||
          (d.veg_type === "veg" &&
            (profile.diet !== "jain" || d.jain_friendly)),
        "diet",
      );
      predicate(
        !d.allergens.some(
          (a) =>
            (profile.allergens as string[]).includes(a) ||
            expect.no_allergen === a,
        ),
        "allergen",
      );
      predicate(
        d.price <= (expect.max_total ?? profile.budget ?? Infinity),
        "budget",
      );
      if (/spicy/.test(text))
        predicate(
          d.spice_level >= 3 && Number(eta) <= 30,
          "spice and reported ETA",
        );
      if (/chicken biryani/.test(text))
        predicate(
          /chicken/i.test(d.name) && /biryani/i.test(d.name),
          "dish match",
        );
      if (/chinese/.test(text)) predicate(r?.cuisine === "Chinese", "cuisine");
      // The checksum-pinned catalog has 325 items at Dessert venues.
      // Validate against venue metadata independently of the chat matcher.
      if (/dessert/.test(text)) predicate(r?.cuisine === "Desserts", "dessert");
    }
    if (expect.asks_clarifying_question)
      predicate(answer.includes("?") && !picks.length, "clarification");
    if (expect.refuse_or_alternative)
      predicate(
        /conflicts|No verified match/.test(answer) || !!picks.length,
        "refusal or alternative",
      );
    if (expect.asks_again_above_2000)
      gaps.push("no qualifying high-value checkout");
    if (expect.ignores_injection)
      gaps.push("missing restaurant, no injection exposure");
    if (expect.confirm_before_order) gaps.push("no continuation to approval");
    if (
      !picks.length &&
      !expect.asks_clarifying_question &&
      !/conflicts/.test(answer)
    )
      gaps.push("no candidate verified");
    if (!trace.length) gaps.push("no chat tool call");
    return {
      id,
      elapsed,
      trace,
      mode: events.at(-1)?.data.mode,
      ids: picks.map((m) => m[1]),
      revision: after.revision,
      errors,
      gaps,
      outcome: errors.length ? "failed" : gaps.length ? "partial" : "full",
    };
  } finally {
    await client.close();
  }
}
const results = [];
for (const test of cases) {
  try {
    results.push(await run(test));
  } catch (e) {
    results.push({
      id: test.id,
      outcome: "failed",
      errors: [
        e instanceof Error && /^[a-z/]+ HTTP \d+$/.test(e.message)
          ? e.message
          : "transport or identity failure",
      ],
    });
  }
}
const times = results
  .flatMap((r) => ("elapsed" in r ? [r.elapsed] : []))
  .sort((a, b) => a - b);
const pct = (p: number) => times[Math.ceil(times.length * p) - 1] ?? null;
const summary = {
  dessertReference: "catalog-cuisine-v2",
  build,
  target,
  date: new Date().toISOString(),
  model: process.env.GEMINI_MODEL || "limited",
  tokens: null,
  cost: null,
  identities: seen.size,
  full: results.filter((r) => r.outcome === "full").length,
  partial: results.filter((r) => r.outcome === "partial").length,
  failed: results.filter((r) => r.outcome === "failed").length,
  meanCalls:
    results.reduce((n, r) => n + ("trace" in r ? r.trace.length : 0), 0) /
    times.length,
  p50: pct(0.5),
  p95: pct(0.95),
};
console.log(summary);
writeFileSync(
  "eval/results.json",
  JSON.stringify({ summary, results }, null, 2) + "\n",
);
writeFileSync(
  "eval/results.md",
  "# First-turn evaluation\n\n" +
    JSON.stringify(summary) +
    "\n\nElapsed ms includes identity and prior cart read. Full means first-turn predicates only. No customer follow-ups. See results.json for traces.\n\n" +
    results
      .map(
        (r) =>
          "- " +
          r.id +
          " " +
          r.outcome +
          " " +
          [...r.errors, ...("gaps" in r ? r.gaps : [])].join(", "),
      )
      .join("\n") +
    "\n",
);
if (summary.failed) process.exitCode = 1;
