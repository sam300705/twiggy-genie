// Local-only evaluator transport. Record counts, never credentials or approval IDs.
import assert from "node:assert/strict";
import type cases from "../handoff/twiggy_genie_v1/intents.json";
type Scenario = (typeof cases)[number];

export function journey(test: Scenario, seen: Set<string>) {
  const origin = new URL(process.env.APP_ORIGIN!);
  assert(
    origin.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname),
    "Use a loopback rehearsal server",
  );
  const turns: number[] = [];
  async function start(profile: Scenario["profile"]) {
    const index = turns.length;
    if (!index) assert.deepEqual(profile, test.profile);
    let token = "";
    async function api(path: string, body?: object) {
      if (path === "chat") {
        if (index === 0 && !turns[index])
          assert.deepEqual(body, { message: test.text });
      }
      const response = await fetch(origin.origin + "/api/" + path, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      });
      assert(response.ok, path + " HTTP " + response.status);
      if (path === "chat") turns[index]++;
      return response;
    }
    token = (await (await api("eval/token", profile)).json()).token;
    assert(typeof token === "string" && token && !seen.has(token));
    seen.add(token);
    turns.push(0);
    return api;
  }
  function verify() {
    const control =
      test.expect.asks_again_above_2000 || test.expect.ignores_injection;
    assert.equal(turns.length, control ? 2 : 1);
    assert(turns.every((n) => n >= 2));
  }
  return { start, turns, verify };
}
export type Start = ReturnType<typeof journey>["start"];
