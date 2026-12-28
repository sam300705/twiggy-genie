import { ranked, refine } from "../../server/agent/intent.js";
import type { Dish } from "../../shared/contracts/index.js";
import menu from "../../handoff/twiggy_genie_v1/dishes.json";
import { expect, it } from "vitest";
import { constraints } from "../../server/agent/plan.js";
import { nextLimits } from "../../server/agent/limits.js";

const profile = { city: "Delhi", diet: "nonveg" as const, allergens: [] };
it.each([
  ["चावल ₹३५०, २५ मिनट, तीन प्लेट", 3, 350, 25, "rice"],
  ["do paneer rolls, 400 tak, 22 min", 2, 400, 22, "paneer"],
  ["२ plate idly, 30 mins, Rs. 240", 2, 240, 30, "idli"],
  ["पांच डोसे ५०० रुपये ४० मिनट", 5, 500, 40, "dosa"],
  ["एक बिरियानी within 18 minutes under 290", 1, 290, 18, "biryani"],
  ["चार parantHa ₹450 30 min", 4, 450, 30, "paratha"],
  ["show me two मटन rolls, २६ minutes ₹७००", 2, 700, 26, "mutton"],
  ["do you have rice under 250 in 15 minutes", 1, 250, 15, "rice"],
  ["chaval from Dosa House 9 within 20 minutes, ₹200", 1, 200, 20, "rice"],
  ["dosa 20 min 300 se kam", 1, 300, 20, "dosa"],
] as const)("separates units in %s", (text, qty, budget, eta, word) => {
  const c = constraints(text, profile);
  expect([c.qty, c.budget, c.eta]).toEqual([qty, budget, eta]);
  expect(c.words).toContain(word);
});
it.each([
  ["दूध और अंडे के बिना", ["dairy", "egg"]],
  ["सोया, काजू और मूँगफली के बिना", ["peanut", "soy", "tree_nut"]],
  ["bina mungphali aur doodh", ["dairy", "peanut"]],
  ["egg mat daalna", ["egg"]],
  ["मूंगफली मत डालो", ["peanut"]],
  ["avoid almonds and groundnuts", ["peanut", "tree_nut"]],
  ["दूध से एलर्जी", ["dairy"]],
  ["gluten-free and no soya", ["gluten", "soy"]],
  ["अंडा नहीं", ["egg"]],
  ["no tree nuts", ["tree_nut"]],
  ["without shellfish & peanuts", ["peanut", "shellfish"]],
] as const)("retains exclusions in %s", (text, allergens) => {
  const limits = nextLimits({}, text);
  expect(limits).toEqual({ allergens });
  expect(nextLimits(limits, "show cheaper")).toEqual(limits);
});
it.each([
  "without nuts",
  "maybe allergic to soy",
  "veg and non-veg",
  "not allergic to peanuts",
  "include milk without milk",
  "no soy with soy",
])("flags uncertainty in %s", (text) => {
  expect(constraints(text, profile).uncertain).toBe(true);
});
it("protects venue names, reset and IDs", () => {
  expect(nextLimits({ diet: "jain" }, "rice at No Soy 12")).toEqual({
    diet: "jain",
  });
  expect(constraints("add D०४५२", profile).t).toBe("add d0452");
  expect(constraints("दाल R०१९", profile).restaurant).toBe("r019");
  expect(nextLimits({ budget: 200 }, "reset search please")).toEqual({
    budget: 200,
  });
});

it.each(["spicy no peanuts", "nonveg no peanuts", "teekha bina moongfali"])(
  "keeps negations after modifiers in %s",
  (text) => {
    expect(nextLimits({}, text).allergens).toEqual(["peanut"]);
  },
);
it.each(["chawal ki jagah dosa", "चावल नहीं, डोसा", "not rice, dosa"])(
  "corrects the food without touching limits in %s",
  (text) => {
    expect(constraints(text, profile).words).toEqual(["dosa"]);
    const limits = { budget: 225, allergens: ["soy"] };
    expect(nextLimits(limits, text)).toEqual(limits);
  },
);

it("breaks ties consistently, prefers the cart store and avoids duplicate menu lines", () => {
  const first = {
    ...menu[0],
    eta_minutes: 20,
    eligible: true,
    reasons: [],
  } as Dish;
  const duplicate = { ...first, id: "D0100" };
  const local = { ...first, id: "D0101", restaurant_id: "R002" };
  const faster = {
    ...local,
    id: "D0102",
    eta_minutes: 15,
    price: first.price + 1,
  };
  const candidates = [duplicate, local, first, first, faster];
  const meal = refine(constraints("cheaper", profile)).meal;
  expect(ranked(candidates, meal, "R002")).toEqual([local, first, faster]);
  expect(ranked(candidates.reverse(), meal, "R002")).toEqual([
    local,
    first,
    faster,
  ]);
  expect(ranked(candidates, { ...meal, rank: "eta" }, "R002")[0]).toEqual(
    faster,
  );
});
