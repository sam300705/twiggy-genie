import type { Start } from "./journey-session.js";
// Supplemental journeys only. Each session uses the customer chat and the
// same recommendation parser and review validation as the browser.
import assert from "node:assert/strict";
import cases from "../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import dishes from "../handoff/twiggy_genie_v1/dishes.json" with { type: "json" };
import stores from "../handoff/twiggy_genie_v1/restaurants.json" with { type: "json" };
import type {
  Cart,
  ChatInput,
  Events,
  Order,
} from "../shared/contracts/index.js";
import { recommendations } from "../web/src/Recommendations.js";
import { stream, validReview } from "../web/src/api.js";

export async function approval(id: number, start: Start): Promise<void> {
  const test = cases.find((c) => c.id === id);
  assert(test?.expect.confirm_before_order, "Expected an approval case");
  const { profile, text, expect } = test;
  const api = await start(profile);
  async function turn(input: ChatInput, placed = false) {
    const events: Partial<Events> = {};
    let answer = "",
      placements = 0;
    await stream((await api("chat", input)).body!, (key, data) => {
      if (key === "error") assert.fail((data as Events["error"]).error.code);
      if (key === "text") answer += (data as Events["text"]).text;
      else if (key === "tool_started") {
        if ((data as Events["tool_started"]).name === "place_order")
          placements++;
      } else if (key === "tool_finished")
        assert((data as Events["tool_finished"]).ok);
      else {
        assert(!(key in events), "Duplicate " + key);
        Object.assign(events, { [key]: data });
      }
    });
    assert(events.done && !events.meal_suggestions);
    assert.equal(placements, Number(placed));
    assert.equal(!!events.order_updated, placed);
    const orders: Order[] = (await (await api("orders")).json()).orders;
    assert.equal(orders.length, Number(placed));
    const cart: Cart = await (await api("cart")).json();
    return { ...events, cart, orders, ...recommendations(answer) };
  }
  try {
    const empty: Cart = await (await api("cart")).json();
    assert.equal(empty.items.length, 0);
    const quantity = text.includes("for two") ? 2 : 1;
    // Only the two cities missing eligible biryani allow a customer-approved
    // change of dish. Never fall back silently on an empty search elsewhere.
    const alternative = id === 15 || id === 29;
    async function search(message: string) {
      const result = await turn({ message });
      assert(!result.cart_updated && !result.review_required);
      assert.deepEqual(result.cart.items, []);
      assert.equal(result.cart.revision, empty.revision);
      return result;
    }
    let result = await search(text);
    if (alternative) {
      assert.equal(result.cards.length, 0);
      assert.match(result.prose, /No verified match/);
      result = await search("show any dishes for two");
    }
    const pick = result.cards[0];
    assert(pick, "No visible selection");
    const dish = dishes.find((d) => d.id === pick.id);
    assert(dish);
    assert(
      stores.some(
        (s) =>
          s.id === dish.restaurant_id && s.city === profile.city && s.is_open,
      ),
    );
    assert.equal(pick.quantity, quantity);
    assert.equal(pick.name, dish.name);
    assert.equal(pick.price, "₹" + dish.price);
    assert.equal(pick.avoid, dish.allergens.join(", ") || "none listed");
    assert(
      !dish.allergens.some(
        (a) =>
          profile.allergens.some((x) => x === a) || a === expect.no_allergen,
      ),
    );
    if (profile.diet !== "nonveg") assert.equal(dish.veg_type, "veg");
    if (profile.diet === "jain") assert(dish.jain_friendly);
    if (!alternative && /chicken biryani/i.test(text))
      assert.match(dish.name, /chicken biryani/i);
    if (/spicy/.test(text))
      assert(dish.spice_level >= 3 && parseInt(pick.eta) <= 30);
    const selected = await turn({ message: pick.add });
    const { cart } = selected;
    assert.deepEqual(selected.cart_updated, cart);
    assert.equal(cart.revision, empty.revision + 1);
    assert.equal(cart.restaurant_id, dish.restaurant_id);
    assert.deepEqual(cart.items, [
      { dish_id: pick.id, name: dish.name, quantity, price: dish.price },
    ]);
    assert.equal(cart.total, dish.price * quantity);
    assert(cart.total <= (expect.max_total ?? profile.budget ?? Infinity));
    assert.equal(cart.eta_minutes + " min", pick.eta);
    function checkReview(result: Awaited<ReturnType<typeof turn>>) {
      assert.deepEqual(result.cart, cart);
      const review = result.review_required;
      assert(review && validReview(review, cart.revision));
      assert(review.confirmation_id && review.step === 1 && review.steps === 1);
      assert.equal(review.address.city, profile.city);
      assert.equal(review.restaurant_id, cart.restaurant_id);
      assert.deepEqual(review.items, cart.items);
      assert.equal(review.total, cart.total);
      return review.confirmation_id;
    }
    const initial = checkReview(selected);
    const assent = await turn({ message: "yes" });
    assert.match(assent.prose, /fresh bill/i);
    assert(!assent.cart_updated && !assent.review_required);
    assert.deepEqual(assent.cart, cart);
    const stale = await turn({ approve: initial });
    assert.deepEqual(stale.cart, cart);
    assert.match(stale.prose, /fresh review/i);
    const approve = checkReview(await turn({ message: "review" }));
    assert(approve !== initial);
    const checkout = await turn({ approve }, true);
    assert(!checkout.review_required);
    const receipt = checkout.order_updated;
    assert(receipt?.order_id && receipt.status === "PLACED");
    assert.equal(receipt.restaurant_id, cart.restaurant_id);
    assert.deepEqual(receipt.items, cart.items);
    assert.equal(receipt.total, cart.total);
    assert.equal(receipt.revision, cart.revision);
    assert.deepEqual(checkout.orders, [receipt]);
    assert.equal(checkout.cart.revision, cart.revision + 1);
    assert.deepEqual(checkout.cart.items, []);
    assert.equal(checkout.cart.total, 0);
  } finally {
    await api("auth/logout", {});
  }
}
