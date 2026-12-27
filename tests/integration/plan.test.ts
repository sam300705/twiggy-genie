import { expect, it } from "vitest";
import { constraints } from "../../server/agent/plan.js";
import data from "../../handoff/twiggy_genie_v1/dishes.json";
import type { Dish, Profile } from "../../shared/contracts/index.js";
const p: Profile = {
  diet: "veg",
  city: "Bengaluru",
  budget: 500,
  allergens: ["peanut"],
};
const rice = data
  .filter((d) => d.restaurant_id === "R019")
  .map((d) => ({
    ...d,
    eligible: true,
    reasons: [],
    eta_minutes: d.prep_minutes + 4,
  })) as Dish[];
it("combines ETA, budget, diet and spice", () => {
  const picks = rice.filter(
    constraints("spicy rice within 25 minutes", p).matches,
  );
  expect(picks.map((d) => d.id)).toContain("D0459");
  expect(picks.map((d) => d.id)).not.toContain("D0453");
  expect(picks.filter(constraints("no soy", p).safe)).toHaveLength(0);
});
it("tighter cap always wins", () => {
  expect(constraints("Bhai 400 ke andar kuch mast mangwa de", p).budget).toBe(
    400,
  );
  expect(constraints("under 800", p).budget).toBe(500);
});

import { nextLimits } from "../../server/agent/limits.js";
import { applyLimits } from "../../server/commerce/limits.js";

it("retains only temporary limits through a follow-up and never weakens the profile", () => {
  const start = nextLimits({}, "rice under ₹300 without soy");
  const follow = nextLimits(start, "show cheaper rice");
  expect(follow).toEqual({ budget: 300, allergens: ["soy"] });
  expect(nextLimits(follow, "under 800")).toEqual(follow);
  expect(applyLimits(p, follow)).toEqual({
    ...p,
    budget: 300,
    allergens: ["peanut", "soy"],
  });
  expect(applyLimits(p, nextLimits(follow, "reset search"))).toEqual(p);
  expect(nextLimits(follow, "please reset search for me")).toEqual(follow);
});
it("combines allergen lists and multiple monetary limits independently of minutes", () => {
  const text =
    "Jain lunch under ₹1,200 within 20 min, max 900.50 without soy, tree nuts and eggs";
  expect(nextLimits({}, text)).toEqual({
    diet: "jain",
    budget: 900.5,
    allergens: ["egg", "soy", "tree_nut"],
  });
  expect(constraints(text, p).words).not.toContain("egg");
  expect(nextLimits({ diet: "jain" }, "veg dinner")).toEqual({ diet: "jain" });
  expect(nextLimits({}, "non-veg under 25 minutes")).toEqual({});
});
