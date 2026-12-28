import { expect, it } from "vitest";
import dishes from "../../handoff/twiggy_genie_v1/dishes.json";
import stores from "../../handoff/twiggy_genie_v1/restaurants.json";

it("checks every catalog dessert label independently of recommendation code", () => {
  const venues = new Set(
    stores.filter((r) => r.cuisine === "Desserts").map((r) => r.id),
  );
  const families = new Set([
    "Rasmalai",
    "Fruit Custard",
    "Peanut Chikki",
    "Gulab Jamun",
    "Chocolate Brownie",
  ]);
  const labeled = dishes.filter((d) => venues.has(d.restaurant_id));
  expect(labeled).toHaveLength(325);
  expect(labeled.map((d) => d.id)).toEqual(
    dishes
      .filter((d) =>
        families.has(d.name.replace(/ \((Regular|Large|Special|Combo)\)$/, "")),
      )
      .map((d) => d.id),
  );
});
