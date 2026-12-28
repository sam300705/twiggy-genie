import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { expect, it, vi } from "vitest";
import { chatRouter } from "../../server/agent/chat.js";
import { constraints } from "../../server/agent/plan.js";
import { migrate, pool, seed } from "../../server/db/index.js";
import { createApp } from "../../server/http/index.js";
import type { Dish, Events, Profile } from "../../shared/contracts/index.js";
import { stream } from "../../web/src/api.js";

const profile: Profile = { city: "Pune", diet: "veg", allergens: ["tree_nut"] };
const request = "a dessert under 150";
function dish(name: string, allergens: string[] = []): Dish {
  return {
    name,
    allergens,
    id: "D0558",
    restaurant_id: "R023",
    price: 100,
    veg_type: "veg",
    jain_friendly: true,
    eligible: true,
    reasons: [],
    prep_minutes: 10,
    eta_minutes: 20,
    rating: 4,
    spice_level: 0,
  };
}

it.each(["dessert", "desserts", "sweets", "mithai", "mithais"])(
  "matches all five %s families and their menu variants",
  (alias) => {
    const { matches } = constraints(alias + " under 150", profile);
    for (const name of [
      "Gulab Jamun",
      "Rasmalai",
      "Fruit Custard",
      "Chocolate Brownie",
      "Peanut Chikki",
    ])
      for (const suffix of [
        "",
        " (Regular)",
        " (Large)",
        " (Special)",
        " (Combo)",
      ])
        expect(matches(dish(name + suffix)), name + suffix).toBe(true);
    for (const name of [
      "Sweet Corn",
      "Brownie Rice",
      "Jamun Salad",
      "Paneer Tikka",
    ])
      expect(matches(dish(name))).toBe(false);
  },
);

it("preserves explicit dish words and bounds category aliases", () => {
  const brownie = dish("Chocolate Brownie (Special)");
  expect(
    constraints("dessert chocolate brownies", profile).matches(brownie),
  ).toBe(true);
  for (const text of [
    "mithai gulab jamun",
    "fruit custard dessert",
    "sweet corn",
    "sweets regular",
  ])
    expect(constraints(text, profile).matches(brownie)).toBe(false);
  for (const text of [
    "sweet corn",
    "bittersweet corn",
    "desserted corn",
    "mithaiwala corn",
  ])
    expect(constraints(text, profile).matches(dish("Sweet Corn"))).toBe(true);
});

it("keeps price, availability, diet and independent exclusions in force", () => {
  const chikki = dish("Peanut Chikki", ["peanut"]);
  const { matches } = constraints(request, profile);
  expect(matches(chikki)).toBe(true);
  expect(matches({ ...chikki, price: 151 })).toBe(false);
  expect(matches({ ...chikki, eligible: false, reasons: ["CLOSED"] })).toBe(
    false,
  );
  expect(matches({ ...chikki, veg_type: "egg" })).toBe(false);
  expect(matches(dish("Rasmalai", ["tree_nut"]))).toBe(false);
  expect(constraints("mithai without peanuts", profile).matches(chikki)).toBe(
    false,
  );
  expect(
    constraints("sweets without dairy", profile).matches(
      dish("Fruit Custard", ["dairy"]),
    ),
  ).toBe(false);
});

it("finds the sole eligible dessert through chat and preserves the cart on a narrower search", async () => {
  if (!process.env.DATABASE_URL)
    throw Error("Use a disposable PostgreSQL database");
  const schema = "dessert_" + randomUUID().replaceAll("-", "");
  const url = new URL(process.env.DATABASE_URL);
  pool.options.options = "-c search_path=" + schema;
  url.searchParams.set("options", pool.options.options);
  vi.stubEnv("DATABASE_URL", url.href);
  vi.stubEnv("GEMINI_API_KEY", undefined);
  const app = await createApp();
  const server = createServer(app);
  try {
    await pool.query("create schema " + schema);
    expect(
      (await pool.query("select current_schema() as name")).rows[0].name,
    ).toBe(schema);
    await migrate();
    await seed();
    // Keep one Pune chikki, a dairy custard and the other cities' original menus.
    await pool.query(`update dishes set paise = 15100 where id not in ('D0558','D0559')
      and restaurant in (select id from restaurants where data->>'city' = 'Pune')`);
    app.use(await chatRouter());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Missing port");
    const origin = "http://127.0.0.1:" + address.port;
    vi.stubEnv("APP_ORIGIN", origin);
    vi.stubEnv("MCP_URL", origin + "/mcp");
    const headers = { "content-type": "application/json" };
    async function identity(city: string) {
      const login = await fetch(origin + "/api/eval/token", {
        method: "POST",
        headers,
        body: JSON.stringify({ ...profile, city }),
      });
      expect(login.status).toBe(200);
      return "Bearer " + (await login.json()).token;
    }
    const authorization = await identity(profile.city);
    async function chat(message: string, bearer = authorization) {
      const response = await fetch(origin + "/api/chat", {
        method: "POST",
        headers: { ...headers, authorization: bearer },
        body: JSON.stringify({ message }),
      });
      expect(response.status).toBe(200);
      let text = "";
      await stream(response.body!, (event, data) => {
        expect(event).not.toBe("error");
        if (event === "text") text += (data as Events["text"]).text;
        if (event === "done") expect(data).toEqual({ mode: "limited" });
      });
      return text;
    }
    const cart = async () =>
      (
        await fetch(origin + "/api/cart", { headers: { authorization } })
      ).json();
    for (const city of ["Mumbai", "Hyderabad"]) {
      const none = await chat(request, await identity(city));
      expect(none).toContain("No verified match");
      for (const term of [city, "dessert", "veg", "tree_nut", "₹150", "?"])
        expect(none).toContain(term);
      expect(none).not.toMatch(/D\d{4}/);
    }
    // With the sole matching venue closed, neither other cities nor
    // over-budget desserts should leak into the results.
    await pool.query(
      `update restaurants set data = data || '{"is_open":false}' where id = 'R023'`,
    );
    const closed = await chat(request + " without dairy");
    expect(closed).toContain("No verified match");
    expect(closed).not.toMatch(/D\d{4}/);
    await pool.query(
      `update restaurants set data = data || '{"is_open":true}' where id = 'R023'`,
    );
    const answer = await chat(request);
    expect(answer.match(/D\d{4}/g)).toEqual(["D0558"]);
    expect(answer).toContain("Peanut Chikki (Large)");
    expect(answer).toContain("allergens: peanut");
    await chat("add D0558");
    const before = await cart();
    expect(before).toMatchObject({ total: 100, eligible: true, revision: 1 });
    const empty = await chat("mithai without peanuts");
    for (const filter of ["Pune", "veg", "₹150", "tree_nut", "dairy", "peanut"])
      expect(empty).toContain(filter);
    expect(empty).toMatch(/No verified match.*\?/s);
    expect(empty).not.toMatch(/D\d{4}|allergy.safe/i);
    // The new exclusion blocks checkout without editing the existing line.
    expect(await cart()).toEqual({ ...before, eligible: false });
  } finally {
    server.close();
    vi.unstubAllEnvs();
    await pool.query("drop schema if exists " + schema + " cascade");
    await pool.end();
  }
}, 20000);
