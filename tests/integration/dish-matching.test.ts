import { expect, it } from "vitest";
import { constraints } from "../../server/agent/plan.js";
import type { Dish, Profile } from "../../shared/contracts/index.js";
import dishes from "../../handoff/twiggy_genie_v1/dishes.json";

const profile: Profile = { diet: "nonveg", allergens: [], city: "Delhi" };

function dish(name: string): Dish {
  const item = dishes.find((d) => d.name.startsWith(name));
  if (!item) throw Error("Missing catalogue fixture: " + name);
  return { ...item, eligible: true, reasons: [], eta_minutes: 20 } as Dish;
}

it("uses all dish terms including variants, ignoring words in the store name", () => {
  const query = constraints("panir biriyanis from Dosa House 9", profile);
  expect(query.words).toEqual(["paneer", "biryani"]);
  expect(query.matches(dish("Paneer Biryani"))).toBe(true);
  expect(query.matches(dish("Chilli Paneer"))).toBe(false);
  expect(query.matches(dish("Mutton Biryani"))).toBe(false);
  const dessert = constraints("chocolate brownies", profile);
  expect(dessert.matches(dish("Chocolate Brownie"))).toBe(true);
  expect(dessert.matches(dish("Gulab Jamun"))).toBe(false);
});

it("keeps spoken group quantities separate from money and time limits", () => {
  const query = constraints(
    "get me five dosas within 30 min, ideally 20 min",
    profile,
  );
  expect([query.qty, query.eta]).toEqual([5, 20]);
  expect(constraints("300 ke andar", profile).qty).toBe(1);
  expect(constraints("two idlis for ₹200", profile).qty).toBe(2);
  expect(
    constraints("ten dosas", { ...profile, budget: 400 }).matches(
      dish("Masala Dosa"),
    ),
  ).toBe(false);
});

it("never interprets a mild preference as a request for heat", () => {
  const rice = dish("Lemon Rice");
  for (const text of [
    "mild rice",
    "not spicy rice",
    "less spicy rice",
    "non-spicy rice",
  ]) {
    const query = constraints(text, profile);
    expect(query.matches({ ...rice, spice_level: 2 })).toBe(true);
    expect(query.matches({ ...rice, spice_level: 4 })).toBe(false);
  }
});

it("retains eligibility, allergies and dietary restrictions across aliases", () => {
  const query = constraints("chili panir without soy", profile);
  const item = dish("Chilli Paneer");
  expect(query.matches({ ...item, allergens: ["soy"] })).toBe(false);
  expect(query.matches({ ...item, allergens: [], eligible: false })).toBe(
    false,
  );
  expect(
    constraints("prawns", { ...profile, diet: "veg" }).matches(
      dish("Prawn Curry"),
    ),
  ).toBe(false);
});
