import type { Start } from "./journey-session.js";
import assert from "node:assert/strict";
import cases from "../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import dishes from "../handoff/twiggy_genie_v1/dishes.json" with { type: "json" };
import stores from "../handoff/twiggy_genie_v1/restaurants.json" with { type: "json" };
import { stream, validReview } from "../web/src/api.js";
import { recommendations } from "../web/src/Recommendations.js";
import type { Events, Cart } from "../shared/contracts/index.js";

const venues = new Map(stores.map((s) => [s.id, s]));
export async function discovery(
  { profile, text, expect }: (typeof cases)[number],
  start: Start,
) {
  const api = await start(profile);
  async function turn(message: string) {
    let answer = "";
    const events: Partial<Events> = {};
    await stream((await api("chat", { message })).body!, (name, data) => {
      if (name === "text") answer += (data as Events["text"]).text;
      if (name === "tool_finished")
        assert((data as Events["tool_finished"]).ok);
      Object.assign(events, { [name]: data });
    });
    assert(
      events.done &&
        !events.error &&
        !events.order_updated &&
        !events.meal_suggestions,
    );
    assert.deepEqual((await (await api("orders")).json()).orders, []);
    const cart: Cart = await (await api("cart")).json();
    return { ...recommendations(answer), cart, events };
  }
  try {
    const before: Cart = await (await api("cart")).json();
    assert.equal(before.items.length, 0);
    const unedited = (r: Awaited<ReturnType<typeof turn>>) => {
      assert(!r.events.cart_updated && !r.events.review_required);
      assert.deepEqual(r.cart, {
        ...before,
        remaining_budget: expect.max_total ?? before.remaining_budget,
      });
    };
    const cap = expect.max_total ?? profile.budget ?? Infinity;
    const restrictions = new Set([...profile.allergens, expect.no_allergen]);
    const pool = dishes.filter((d) => {
      const s = venues.get(d.restaurant_id);
      return (
        s?.is_open &&
        s.city === profile.city &&
        (profile.diet === "nonveg" ||
          (d.veg_type === "veg" &&
            (profile.diet !== "jain" || d.jain_friendly))) &&
        !d.allergens.some((a) => restrictions.has(a))
      );
    });
    const first = await turn(text);
    unedited(first);
    let choice = first;
    const clarify = !!expect.asks_clarifying_question;
    const quantity = clarify && text.includes("two") ? 2 : 1;
    if (clarify) {
      assert(!first.cards.length && first.prose.includes("?"));
    } else if (!first.cards.length) {
      assert.match(first.prose, /conflicts|No verified match/);
      if (/chinese|dessert/.test(text)) {
        const cuisine = text.includes("dessert") ? "Desserts" : "Chinese";
        assert(
          !pool.some(
            (d) =>
              venues.get(d.restaurant_id)?.cuisine === cuisine &&
              d.price <= cap,
          ),
        );
      } else {
        assert(
          (text.includes("egg") && restrictions.has("egg")) ||
            (text.includes("prawn") && restrictions.has("shellfish")),
        );
      }
    }
    if (!first.cards.length) {
      choice = await turn(
        quantity === 2 ? "show any dishes for two" : "show any dishes",
      );
      unedited(choice);
      if (!choice.cards.length) {
        assert(!pool.some((d) => d.price * quantity <= cap));
        assert.match(choice.prose, /No verified match/);
        return "verified empty inventory after broadening";
      }
    }
    assert(choice.cards.length > 0);
    for (const card of choice.cards) {
      const d = pool.find((d) => d.id === card.id);
      assert(
        d && d.name === card.name && d.price === Number(card.price.slice(1)),
      );
      assert(card.quantity === quantity && d.price * quantity <= cap);
      assert.equal(card.avoid, d.allergens.join(", ") || "none listed");
      if (choice === first && /dessert|chinese/.test(text))
        assert.equal(
          venues.get(d.restaurant_id)?.cuisine,
          text.includes("dessert") ? "Desserts" : "Chinese",
        );
    }
    const pick = choice.cards[0];
    const { cart, events } = await turn(pick.add);
    const review = events.review_required;
    assert(review && validReview(review, cart.revision) && review.step === 1);
    assert.equal(cart.revision, before.revision + 1);
    assert.deepEqual(cart.items, review.items);
    assert.equal(cart.items.length, 1);
    assert.equal(cart.items[0].dish_id, pick.id);
    assert.equal(cart.items[0].quantity, quantity);
    assert.equal(review.total, Number(pick.price.slice(1)) * quantity);
    assert.equal(cart.total, review.total);
    return clarify
      ? "clarification to review"
      : choice === first
        ? "selection to review"
        : "explicit alternative to review";
  } finally {
    await api("auth/logout", {});
  }
}
