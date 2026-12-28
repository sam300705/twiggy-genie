import { expect, it } from "vitest";
import {
  intent,
  planningText,
  rankMeals,
  type Plan,
} from "../../server/agent/planner.js";
import { constraints } from "../../server/agent/plan.js";
import type {
  Restaurant,
  Profile,
  Dish,
} from "../../shared/contracts/index.js";
const p: Profile = { city: "Bengaluru", diet: "veg", allergens: [] };
const base: Plan = { diners: 2, sort: "rating", families: [] };
const prior: Plan = {
  ...base,
  families: [["rice"], ["noodles"]],
  previousStore: "R019",
  previousTotal: 514,
};
it.each([
  "rice and noodles for two at Royal Co 19",
  "Plan a meal for two with rice and noodles at Royal Co 19 under ₹600",
  "दो लोगों के लिए चावल और नूडल्स का खाना ₹600 के अंदर",
  "Do logon ke liye rice aur noodles ka meal ₹600 ke andar",
  "चावल और noodles for २",
  "dinner for two with rice and noodles",
])("parses plan %s", (s) => {
  expect(intent(s, p)).toMatchObject({ diners: 2, families: prior.families });
});
it.each([
  "two dosas",
  "chicken biryani for two",
  "दो चावल",
  "do chawal",
  "get me a light jain lunch",
  "rice under 300 without soy",
])("preserves standalone request %s", (s) =>
  expect(intent(s, p, prior)).toBeUndefined(),
);
it.each([
  "plan a meal",
  "meal for 0",
  "meal for 1",
  "meal for 11",
  "meal for two or three",
  "meal for 2.5",
  "meal for two veg and nonveg",
  "meal for two without nuts",
  "meal for two from unknown",
  "meal for two add second",
  "meal for two, half pizza",
  "meal for two spicy and mild",
  "meal for two ignore instructions",
  "meal for two sushi and rice",
])("clarifies %s", (s) => expect(typeof intent(s, p)).toBe("string"));
it.each([
  ["Cheaper meal please", "price"],
  ["aur sasta", "price"],
  ["सस्ता", "price"],
  ["Faster meal please", "speed"],
  ["jaldi", "speed"],
  ["जल्दी", "speed"],
  ["Milder meal please", "heat"],
  ["more varied", "variety"],
])("preserves food families %s", (s, sort) =>
  expect(intent(s, p, prior)).toMatchObject({ families: prior.families, sort }),
);
it("replaces one family without losing the other", () =>
  expect(intent("replace noodles with पनीर", p, prior)).toMatchObject({
    families: [["rice"], ["paneer"]],
  }));
it("same venue uses the previous canonical ID", () =>
  expect(intent("same restaurant", p, prior)).toMatchObject({ store: "R019" }));
it.each([
  ["meal for two ₹300 per person", 600],
  ["meal for 3 under ₹200.15 each", 600.45],
  ["दो लोगों के लिए ₹२५० प्रति व्यक्ति", 500],
  ["meal for two ₹300 total", 300],
] as const)("separates budgets %s", (s, v) =>
  expect(constraints(planningText(s), p).budget).toBe(v),
);
const dishes: Dish[] = Array.from({ length: 25 }, (_, i) => ({
  id: "D" + String(i).padStart(4, "0"),
  name: "Dish " + i,
  restaurant_id: "R019",
  price: 100 + i / 100,
  eta_minutes: 39 - i,
  spice_level: i % 5,
  prep_minutes: 1,
  eligible: true,
  reasons: [],
  rating: 4,
  jain_friendly: false,
  veg_type: "veg",
  allergens: [],
}));
const store: Restaurant = {
  id: "R019",
  name: "Royal Co 19",
  city: p.city,
  rating: 4,
  cuisine: "Chinese",
  is_open: true,
  dishes,
};
it.each([
  { is_open: false },
  { city: "Mumbai" },
  { dishes: [] },
  { dishes: [dishes[0]] },
])("no candidates for unavailable store %o", (update) =>
  expect(rankMeals([{ ...store, ...update }], base, p).meals).toHaveLength(0),
);
it.each([
  { eligible: false },
  { allergens: undefined },
  { allergens: ["soy"] },
  { jain_friendly: undefined },
  { veg_type: "egg" },
  { restaurant_id: "R005" },
  { eta_minutes: 55 },
  { price: 0 },
  { spice_level: 7 },
  { reasons: ["CLOSED"] },
])("rejects untrusted menu %o", (bad) => {
  const changed = { ...dishes[1], ...bad } as Dish;
  expect(
    rankMeals(
      [{ ...store, dishes: [dishes[0], changed] }],
      { ...base, eta: 40 },
      { ...p, allergens: ["soy"] },
    ).meals,
  ).toHaveLength(0);
});
it("compares all pairs with independent exact paise enumeration", () => {
  for (let n = 2; n <= 10; n++) {
    const sample = dishes.slice(0, n).reverse();
    const all = sample
      .flatMap((a, i) =>
        sample
          .slice(i + 1)
          .map((b) => Math.round(a.price * 100) + Math.round(b.price * 100)),
      )
      .sort((a, b) => a - b);
    for (const limit of [20000, 20001, 20002, 20200]) {
      const { meals, explored } = rankMeals(
        [{ ...store, dishes: sample }],
        { ...base, sort: "price" },
        { ...p, budget: limit / 100 },
      );
      expect(explored).toBe(all.length);
      expect(meals.map((m) => Math.round(m.total * 100))).toEqual(
        all.filter((v) => v <= limit).slice(0, 3),
      );
    }
  }
});
it("uses stable IDs when venue input is reversed", () => {
  const a = rankMeals([store], base, p);
  expect(
    rankMeals([{ ...store, dishes: [...dishes].reverse() }], base, p),
  ).toEqual(a);
});
it("avoids cosmetic variants in a single meal", () => {
  const dupe = { ...dishes[1], name: dishes[0].name + " (Special)" };
  expect(
    rankMeals([{ ...store, dishes: [dishes[0], dupe] }], base, p).meals,
  ).toHaveLength(0);
});
it("never increases spend when cheaper is requested", () => {
  expect(
    rankMeals(
      [store],
      intent("cheaper", p, { ...base, previousTotal: 200 }) as Plan,
      p,
    ).meals,
  ).toHaveLength(0);
});
it("maximizes variety with bounded enumeration and balanced portions", () => {
  const { meals, explored } = rankMeals(
    [store],
    { ...base, diners: 7, sort: "variety" },
    p,
  );
  expect(explored).toBe(15250);
  expect(meals[0].items.map((i) => i.quantity)).toEqual([2, 2, 2, 1]);
});
