import { it, expect } from "vitest";
import { parsePlans, mealEdit, compatible } from "../../web/src/Meals.js";
import example from "../../docs/sprint-3/meal-example.json";
import { validReview } from "../../web/src/api.js";
import type { Review } from "../../shared/contracts/index.js";

const m = example.meals[0];
const item = m.items[0];

it.each([
  null,
  {},
  { ...example, cart_revision: -1 },
  { ...example, cart_revision: 0.5 },
  { ...example, meals: [] },
  { ...example, meals: [m, { ...m, items: [...m.items].reverse() }] },
])("rejects malformed or duplicate options %#", (bad) => {
  expect(parsePlans(bad)).toBeNull();
});

it.each([
  { total: 514.01 },
  { total: NaN },
  { eta_minutes: Infinity },
  { restaurant_id: "R19" },
  { restaurant_name: " " },
  { items: [item] },
  { items: [item, item], total: 572 },
  ...[
    { quantity: 0 },
    { quantity: 1.5 },
    { quantity: 100 },
    { price: Infinity },
    { price: -2 },
    { price: 286.001 },
    { dish_id: "D04510" },
    { allergens: null },
    { allergens: ["unknown"] },
    { spice_level: 6 },
  ].map((change) => ({ items: [{ ...item, ...change }, m.items[1]] })),
])("rejects invalid meals %#", (change) => {
  expect(parsePlans({ ...example, meals: [{ ...m, ...change }] })).toBeNull();
});
it("counts paise exactly and only copies authorized fields", () => {
  const data = {
    ...example,
    meals: [
      {
        ...m,
        total: 228.3,
        items: [{ ...item, price: 0.1, quantity: 3 }, m.items[1]],
      },
    ],
  };
  expect(parsePlans(data)).toEqual(data);
  const body = mealEdit(m, 0);
  expect(body).toEqual({
    restaurant_id: "R019",
    request_id: expect.any(String),
    expected_revision: 0,
    items: [
      { dish_id: "D0451", quantity: 1, price: 286 },
      { dish_id: "D0459", quantity: 1, price: 228 },
    ],
  });
  expect(mealEdit(m, 0).request_id).not.toBe(body.request_id);
});
it("requires compatible empty cart, revision, budget and exclusions", () => {
  const profile = {
    city: "Bengaluru",
    diet: "veg" as const,
    allergens: [],
    budget: 514,
  };
  const context = {
    cart_revision: 0,
    cart_budget: null,
    profile,
    effective: profile,
    temporary: {},
  };
  const c = {
    revision: 0,
    items: [],
    restaurant_id: null,
    total: 0,
    remaining_budget: 514,
    eligible: true,
    eta_minutes: 0,
  };
  expect(compatible(example, c, context)).toBe(true);
  expect(compatible(example, { ...c, items: [item] }, context)).toBe(false);
  expect(compatible(example, { ...c, revision: 1 }, context)).toBe(false);
  for (const limits of [{ allergens: ["soy"] }, { budget: 513.99 }])
    expect(
      compatible(example, c, {
        ...context,
        effective: { ...profile, ...limits },
      }),
    ).toBe(false);
});
it.each([
  [2000, 1],
  [2000.01, 2],
])("keeps the approval threshold at ₹%s", (total, steps) => {
  const review = {
    total,
    steps,
    step: 1,
    eligible: true,
    revision: 1,
    expires_at: new Date(Date.now() + 60000).toISOString(),
  } as Review;
  expect(validReview(review, 1)).toBe(true);
  expect(validReview({ ...review, steps: steps === 1 ? 2 : 1 }, 1)).toBe(false);
});
