import assert from "node:assert/strict";
import { stream } from "../web/src/api.js";
import { connect } from "../server/agent/mcp.js";
import type { Events } from "../shared/contracts/index.js";

export async function retention(restart: () => Promise<void>) {
  const origin = process.env.APP_ORIGIN!;
  assert(process.env.LAB_SCHEMA && new URL(origin).hostname === "127.0.0.1");
  async function identity() {
    const r = await fetch(origin + "/api/eval/token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        city: "Bengaluru",
        budget: 500,
        allergens: ["peanut"],
        diet: "veg",
      }),
    });
    assert(r.ok);
    return "Bearer " + (await r.json()).token;
  }
  const auth = await identity();
  async function chat(message: string) {
    const r = await fetch(origin + "/api/chat", {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/json" },
      body: JSON.stringify({ message }),
    });
    assert(r.ok);
    let text = "";
    await stream(r.body!, (k, v) => {
      if (k === "error") assert.fail((v as Events["error"]).error.code);
      if (k === "text") text += (v as Events["text"]).text;
    });
    return text;
  }
  const second = await identity();
  await chat("rice under 300 without soy");
  await restart();
  const result = await chat("show cheaper rice at Royal Co 19");
  assert.doesNotMatch(
    result,
    /D045[259]|allergens: [^\n]*soy/,
    "soy reappeared on follow-up",
  );
  const a = await connect(auth, () => {}),
    b = await connect(second, () => {});
  try {
    const menu = async (session: typeof a) =>
      (await session.call("get_menu", { restaurant_id: "R019" })).dishes;
    assert(
      (await menu(a)).some(
        (d) =>
          d.id === "D0452" &&
          !d.eligible &&
          d.reasons.includes("ALLERGEN_CONFLICT"),
      ),
    );
    assert((await menu(b)).some((d) => d.id === "D0452" && d.eligible));
    await assert.rejects(
      a.call("add_to_cart", { dish_id: "D0452", quantity: 1 }),
      /ALLERGEN_CONFLICT/,
    );
    const edit = await fetch(origin + "/api/cart/items/D0452", {
      method: "PATCH",
      headers: { authorization: auth, "content-type": "application/json" },
      body: JSON.stringify({ quantity: 1 }),
    });
    assert.equal(edit.status, 422);
    await chat("reset search");
    const picks = await chat("rice at Royal Co 19 under 300");
    assert.match(picks, /D0452/);
    for (const message of [
      "add D04520",
      "add D0452 or D9999",
      "add D9999 special",
      "add D0452 but not now",
    ]) {
      assert.match(await chat(message), /Which exact dish/);
    }
    assert.equal((await a.call("view_cart", {})).revision, 0);
    await chat("show cheaper rice");
    const c = await a.call("add_to_cart", { dish_id: "D0452", quantity: 1 });
    assert.equal(c.remaining_budget, 14);
    await assert.rejects(
      a.call("add_to_cart", { dish_id: "D0459", quantity: 1 }),
      /BUDGET_EXCEEDED/,
    );
    const review = await a.call("preview_order", {});
    await chat("avoid soy");
    await assert.rejects(
      a.call("place_order", { confirmation_id: review.confirmation_id }),
      /ALLERGEN_CONFLICT|ALREADY_USED|CART_CHANGED/,
    );
    assert.equal((await a.call("view_cart", {})).total, 286);
    await chat("reset search");
    assert.equal((await a.call("view_cart", {})).remaining_budget, 214);
    console.log(
      "Session retention passed across restart, chat, REST, MCP, approval, reset and isolated identities",
    );
  } finally {
    await a.client.close();
    await b.client.close();
  }
}
