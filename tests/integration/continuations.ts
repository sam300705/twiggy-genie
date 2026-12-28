// Exercise explicit customer follow-ups separately from the fixed first-turn benchmark.
// Only simulated evaluator sessions. Never submit an approval.
import assert from "node:assert/strict";
import cases from "../../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import { recommendations } from "../../web/src/Recommendations.js";
import { stream, validReview } from "../../web/src/api.js";
import type { Events } from "../../shared/contracts/index.js";

const origin = new URL(process.env.APP_ORIGIN!).origin;
assert(
  ["localhost", "127.0.0.1"].includes(new URL(origin).hostname) ||
    origin === "https://twiggy-genie-sam300705.vercel.app",
);
const requests = cases.filter((c) => c.expect.confirm_before_order);
assert(requests.length);
for (const { id, profile, text } of requests) {
  let token = "";
  async function api(path: string, body?: object) {
    const res = await fetch(origin + "/api/" + path, {
      redirect: "error",
      method: body ? "POST" : "GET",
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    assert(res.ok, path + " HTTP " + res.status);
    return res;
  }
  async function turn(message: string) {
    const events: Partial<Events> = {};
    let answer = "";
    await stream((await api("chat", { message })).body!, (name, data) => {
      if (name === "text") answer += (data as Events["text"]).text;
      Object.assign(events, { [name]: data });
    });
    assert(events.done && !events.error && !events.order_updated);
    return { ...events, ...recommendations(answer) };
  }
  token = (await (await api("eval/token", profile)).json()).token;
  assert(token);
  try {
    let response = await turn(text);
    const quantity = text.includes("for two") ? 2 : 1;
    const alternative = !response.cards.length;
    if (alternative) {
      assert.match(response.prose, /No verified match/);
      assert.equal((await (await api("cart")).json()).items.length, 0);
      // Customer explicitly changes the dish preference, preserving serving count.
      response = await turn(
        quantity === 2 ? "show any dishes for two" : "show any dishes",
      );
    }
    const pick = response.cards[0];
    assert(pick, "No selection for case " + id);
    assert.equal(pick.quantity, quantity);
    const { review_required: review } = await turn(pick.add);
    assert(
      review &&
        validReview(review, (await (await api("cart")).json()).revision),
    );
    assert.equal(review.items.length, 1);
    assert.equal(review.items[0].dish_id, pick.id);
    assert.equal(review.items[0].quantity, quantity);
    assert.equal(review.total, Number(pick.price.slice(1)) * quantity);
    await turn("yes");
    assert.equal((await (await api("orders")).json()).orders.length, 0);
    console.log(
      id,
      alternative ? "explicit alternative" : "original selection",
      "review verified, no automatic order",
    );
  } finally {
    await api("auth/logout", {});
  }
}
