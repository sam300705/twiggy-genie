import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { migrate, seed, pool } from "../../server/db/index.js";
import { discover, simulated } from "../../server/catalog/index.js";
import { constraints } from "../../server/agent/plan.js";
import dishes from "../../handoff/twiggy_genie_v1/dishes.json";
import restaurants from "../../handoff/twiggy_genie_v1/restaurants.json";
import type { Dish, Profile } from "../../shared/contracts/index.js";

const cities = [...new Set(restaurants.map((r) => r.city))];
const base = (name: string) => name.split(" (")[0];
const aliases = [
  ["अंडा", /\begg\b/i],
  ["मूंगफली", /\bpeanut\b/i],
  ["डोसा", /\bdosa\b/i],
  ["पनीर", /\bpaneer\b/i],
  ["पानी पूरी", /^pani puri\b/i],
  ["dabeli", /^dabeli\b/i],
  ["vada paav", /^vada pav\b/i],
  ["पाव भाजी", /^pav bhaji\b/i],
  ["biriyani", /\bbiryani\b/i],
  ["आलू पराठा", /^aloo paratha\b/i],
  ["kadhai panir", /^kadai paneer\b/i],
  [
    "मिठाई",
    /^(gulab jamun|rasmalai|fruit custard|peanut chikki|chocolate brownie)\b/i,
  ],
] as const;

it("recognizes every pinned dish family in chat, including size variants", () => {
  const p: Profile = { city: "Delhi", diet: "nonveg", allergens: [] };
  for (const d of dishes) {
    const c = constraints(base(d.name), p);
    expect(c.words.length, d.name).toBeGreaterThan(0);
    expect(
      c.matches({ ...d, eligible: true, reasons: [], eta_minutes: 30 } as Dish),
      d.name,
    ).toBe(true);
  }
});

it("compares six-city search results to an independent inventory scan, before and after restrictions", async () => {
  const schema = "recall_" + randomUUID().replaceAll("-", "");
  pool.options.options = "-c search_path=" + schema;
  await pool.query("create schema " + schema);
  try {
    expect((await pool.query("select current_schema() as s")).rows[0].s).toBe(
      schema,
    );
    await migrate();
    await seed();
    const db = await pool.connect();
    try {
      for (const city of cities) {
        const open = new Set(
          restaurants
            .filter((r) => r.city === city && r.is_open)
            .map((r) => r.id),
        );
        for (const restricted of [false, true]) {
          const p: Profile = restricted
            ? { city, diet: "veg", allergens: ["peanut"], budget: 250 }
            : { city, diet: "nonveg", allergens: [] };
          const available = dishes.filter(
            (d) =>
              open.has(d.restaurant_id) &&
              (!restricted ||
                (d.price <= 250 &&
                  d.veg_type === "veg" &&
                  !d.allergens.includes("peanut") &&
                  !/peanut/i.test(d.name))),
          );
          for (const [query, match] of aliases) {
            const expected = available
              .filter((d) => match.test(d.name))
              .map((d) => d.id)
              .sort();
            const found: string[] = [];
            let cursor: string | undefined;
            do {
              const result = await discover(db, p, simulated(city), {
                query,
                cursor,
              });
              if (!("restaurants" in result))
                throw Error("Expected restaurant search");
              for (const r of result.restaurants)
                for (const d of r.dishes) found.push(d.id);
              cursor = result.next_cursor ?? undefined;
            } while (cursor);
            expect(found.sort(), city + " " + query + " " + p.diet).toEqual(
              expected,
            );
          }
        }
      }
      const p: Profile = { city: "Bengaluru", diet: "nonveg", allergens: [] };
      expect(
        await discover(db, p, simulated(p.city), { cuisine: "!!!" }),
      ).toMatchObject({ restaurants: [] });
      for (const query of ["!!!", "अज्ञात", "D045", "R01"]) {
        expect(
          await discover(db, p, simulated(p.city), { query }),
        ).toMatchObject({ restaurants: [] });
      }
      expect(
        await discover(db, p, simulated(p.city), {
          query: "!!!",
          restaurant_id: "R019",
        }),
      ).toEqual({ dishes: [] });
    } finally {
      db.release();
    }
  } finally {
    await pool.query("drop schema " + schema + " cascade");
    await pool.end();
  }
}, 30000);
