import { expect, it } from "vitest";
import type { PoolClient } from "pg";
import { discover, simulated } from "../../server/catalog/index.js";
import { outputs } from "../../server/commerce/schema.js";
import stores from "../../handoff/twiggy_genie_v1/restaurants.json";
import dishes from "../../handoff/twiggy_genie_v1/dishes.json";

const profile = { city: "Bengaluru", diet: "veg" as const, allergens: ["soy"] };
const store = stores.find((r) => r.id === "R019")!;
async function search(labels: string[][], query = "rice", cursor?: string) {
  const rows = labels.map((allergens, i) => ({
    r: store,
    d: {
      ...dishes[i],
      id: "D000" + i,
      name: "Rice",
      restaurant_id: store.id,
      veg_type: "veg",
      allergens,
    },
  }));
  const db = { query: async () => ({ rows }) } as unknown as PoolClient;
  const result = await discover(db, profile, simulated(profile.city), {
    allergens: ["peanut"],
    query,
    cursor,
  });
  return outputs.search_restaurants.parse(result);
}
it("reports only a shared blocking label and never the excluded dishes", async () => {
  expect(await search([["soy"], ["soy", "peanut"]])).toEqual({
    restaurants: [],
    next_cursor: null,
    blocking_allergen: "soy",
  });
  expect((await search([["peanut"]])).blocking_allergen).toBe("peanut");
});
it("does not guess a reason for missing inventory or mixed conflicts", async () => {
  expect((await search([["soy"]], "dosa")).blocking_allergen).toBeUndefined();
  expect(
    (await search([["soy"], ["peanut"]])).blocking_allergen,
  ).toBeUndefined();
});
it("does not claim a conflict when a safe match exists, even past the last page", async () => {
  const labels = [["soy"], []];
  const result = await search(labels);
  expect(result.restaurants[0].dishes.map((d) => d.id)).toEqual(["D0001"]);
  expect(result.blocking_allergen).toBeUndefined();
  expect(
    (await search(labels, "rice", "10")).blocking_allergen,
  ).toBeUndefined();
});
