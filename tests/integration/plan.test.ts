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
