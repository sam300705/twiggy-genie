import { expect, it } from "vitest";
import type { PoolClient } from "pg";
import { discover, simulated } from "../../server/catalog/index.js";
import { outputs } from "../../server/commerce/schema.js";
import { refine } from "../../server/agent/intent.js";
import { constraints } from "../../server/agent/plan.js";
import stores from "../../handoff/twiggy_genie_v1/restaurants.json";
import dishes from "../../handoff/twiggy_genie_v1/dishes.json";

const profile = { city: "Bengaluru", diet: "veg" as const, allergens: ["soy"] };
const r = stores.find((s) => s.id === "R019")!;
const d = dishes.find((dish) => dish.restaurant_id === r.id)!;

async function lookup(cuisine: string, open: boolean) {
  const db = {
    query: async () => ({ rows: [{ r: { ...r, is_open: open }, d }] }),
  } as unknown as PoolClient;
  const result = await discover(db, profile, simulated(profile.city), {
    cuisine,
    max_price: 1,
    query: "unlisted dish",
    cursor: "100",
  });
  return outputs.search_restaurants.parse(result);
}

it("reports an unavailable cuisine only when no open menu exists before filtering", async () => {
  expect((await lookup("Chinese", true)).cuisine_unavailable).toBeUndefined();
  expect((await lookup("Chinese", false)).cuisine_unavailable).toBe(true);
  expect((await lookup("Desserts", true)).cuisine_unavailable).toBe(true);
});

it.each([
  "show any dish",
  "show any dishes",
  "any dishes",
  "show me any dishes",
  "please show any dish",
  "show any food",
  "something else",
])(
  "keeps servings, heat and ETA across explicit broadening via %s",
  (phrase) => {
    const original = refine(
      constraints(
        "spicy Chinese rice for two in 40 minutes at Royal Co 19",
        profile,
      ),
    ).meal;
    expect(original.restaurant).toBe("royal co 19");
    const { meal, fresh } = refine(constraints(phrase, profile), original);
    expect(fresh).toBe(true);
    expect(meal).toMatchObject({
      words: [],
      dessert: false,
      heat: "spicy",
      qty: 2,
      eta: 40,
    });
    expect(meal.cuisine).toBeUndefined();
    expect(meal.restaurant).toBeUndefined();
    expect(
      refine(constraints("show any dishes for three", profile), original).meal
        .qty,
    ).toBe(3);
  },
);

it("allows an explicit restart to drop the old serving count", () => {
  const original = refine(constraints("rice for ten", profile)).meal;
  const { meal } = refine(
    constraints("new search, any food", profile),
    original,
  );
  expect(meal.qty).toBe(1);
});
