// Run from the repository root with node --import tsx scripts/audit-desserts.mjs
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { constraints } from "../server/agent/plan.ts";

const load = name => JSON.parse(readFileSync(
  new URL("../handoff/twiggy_genie_v1/" + name + ".json", import.meta.url), "utf8"
));
const dishes = load("dishes");
const restaurants = new Map(load("restaurants").map(r => [r.id, r]));
const intents = load("intents");
const names = new Set(["Gulab Jamun", "Rasmalai", "Fruit Custard",
  "Chocolate Brownie", "Peanut Chikki"]);

// Independent catalog reference. Compare before ranking or result limits.
// ETA is unconstrained here. Supply every open in-city dish to the predicate
// so the planner must still enforce price, diet and listed exclusions.
for (const id of [20, 34, null]) {
  const { profile, text } = intents.find(i => i.id === (id ?? 20));
  const city = id ? profile.city : "Pune";
  const { matches } = constraints(text, { ...profile, city });
  const pool = dishes.filter(d => {
    const r = restaurants.get(d.restaurant_id);
    return r.city === city && r.is_open;
  });
  const expected = pool.filter(d => names.has(d.name.split(" (")[0]) &&
    d.price <= 150 && d.veg_type === "veg" && !d.allergens.includes("tree_nut"));
  const actual = pool.filter(d => matches({ ...d, eligible: true,
    reasons: [], eta_minutes: d.prep_minutes }));
  const extra = actual.filter(d => !expected.includes(d));
  const missed = expected.filter(d => !actual.includes(d));
  console.log(city, { reference: expected.length, matched: actual.length,
    extra: extra.map(d => d.id), missed: missed.map(d => d.id) });
  assert.equal(expected.length, id ? 0 : 30, "Recheck catalog reference");
  assert.equal(extra.length, 0, "Unexpected planner matches");
  if (process.argv.includes("--strict")) assert.equal(missed.length, 0, "Missed desserts");
}
