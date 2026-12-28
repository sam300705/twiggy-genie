import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../../server/http/index.js";
import { chatRouter } from "../../server/agent/chat.js";
import { connect } from "../../server/agent/mcp.js";
import { migrate, pool, seed } from "../../server/db/index.js";
import { searchContext } from "../../server/commerce/limits.js";
import { stream } from "../../web/src/api.js";
import type { Profile, SearchContext } from "../../shared/contracts/index.js";

const schema = "context_" + randomUUID().replaceAll("-", "");
const app = await createApp();
const server = createServer(app);
const api = request(server);
const profile: Profile = {
  city: "Bengaluru",
  diet: "veg",
  allergens: ["peanut"],
  budget: 500,
};
let created = false;
beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw Error("Use disposable PostgreSQL");
  pool.options.options = "-c search_path=" + schema;
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set("options", pool.options.options);
  vi.stubEnv("DATABASE_URL", url.href);
  vi.stubEnv("GEMINI_API_KEY", undefined);
  await pool.query("create schema " + schema);
  created = true;
  expect(
    (await pool.query("select current_schema() as name")).rows[0].name,
  ).toBe(schema);
  await migrate();
  await seed();
  app.use(await chatRouter());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("Missing test listener");
  const origin = "http://127.0.0.1:" + addr.port;
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("MCP_URL", origin + "/mcp");
}, 20000);
afterAll(async () => {
  server.close();
  vi.unstubAllEnvs();
  try {
    if (created) await pool.query("drop schema " + schema + " cascade");
  } finally {
    await pool.end();
  }
});

const path = "/api/search-context";
const token = async () =>
  "Bearer " +
  (await api.post("/api/eval/token").send(profile).expect(200)).body.token;
const read = async (a: string): Promise<SearchContext> =>
  (
    await api
      .get(path)
      .set("Authorization", a)
      .expect("Cache-Control", "no-store")
      .expect(200)
  ).body;
async function chat(auth: string, message: string) {
  const response = await fetch(process.env.APP_ORIGIN + "/api/chat", {
    method: "POST",
    headers: { authorization: auth, "content-type": "application/json" },
    body: JSON.stringify({ message }),
  });
  expect(response.status).toBe(200);
  const events: string[] = [];
  await stream(response.body!, (event) => {
    events.push(event);
  });
  expect(events).not.toContain("error");
  expect(events).not.toContain("order_updated");
  expect(events.at(-1)).toBe("done");
}

it("rejects missing, cross-origin and logged-out requests", async () => {
  const a = await token();
  await api.get(path).expect(401);
  await api
    .get(path)
    .set("Origin", "https://other.example")
    .set("Authorization", a)
    .expect(403);
  await api.post("/api/auth/logout").set("Authorization", a).expect(200);
  await api.get(path).set("Authorization", a).expect(401);
});

it("keeps two logins separate while sharing the same saved profile", async () => {
  const credentials = {
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  const a =
    "Bearer " +
    (
      await api
        .post("/api/auth/signup")
        .send({ ...credentials, profile })
        .expect(200)
    ).body.token;
  const b =
    "Bearer " +
    (await api.post("/api/auth/login").send(credentials).expect(200)).body
      .token;
  const initial = {
    profile,
    temporary: {},
    effective: profile,
    cart_revision: 0,
    cart_budget: null,
  };
  expect(await read(a)).toEqual(initial);
  await chat(a, "rice under 300 without soy");
  await chat(a, "show cheaper rice under 800");
  expect(await read(a)).toEqual({
    ...initial,
    temporary: { budget: 300, allergens: ["soy"] },
    effective: { ...profile, budget: 300, allergens: ["peanut", "soy"] },
  });
  expect(await read(b)).toEqual(initial);
  await api
    .patch("/api/profile")
    .set("Authorization", b)
    .send({ budget: 250 })
    .expect(200);
  expect((await read(a)).effective.budget).toBe(250);
  await chat(a, "reset search");
  expect(await read(a)).toEqual(await read(b));
  expect((await read(a)).effective).toEqual({ ...profile, budget: 250 });
}, 20000);

it("keeps the cart cap across reset, invalidates stale approval and synchronizes REST and MCP", async () => {
  const a = await token();
  const { call, client } = await connect(a, () => {});
  try {
    const cart = await call("add_to_cart", { dish_id: "D0452", quantity: 1 });
    const bill = await call("preview_order", {
      budget: 300.25,
      expected_revision: cart.revision,
    });
    expect(await read(a)).toMatchObject({
      cart_budget: 300.25,
      cart_revision: cart.revision,
      effective: { budget: 300.25 },
    });
    await chat(a, "rice without soy under 290");
    expect((await read(a)).effective.budget).toBe(290);
    expect((await call("view_cart", {})).eligible).toBe(false);
    await chat(a, "reset search");
    const reset = await read(a);
    expect(reset).toEqual({
      profile,
      temporary: {},
      cart_budget: 300.25,
      cart_revision: cart.revision,
      effective: { ...profile, budget: 300.25 },
    });
    await api
      .post("/api/orders")
      .set("Authorization", a)
      .send({ confirmation_id: bill.confirmation_id })
      .expect(409);
    expect(
      (await api.get("/api/orders").set("Authorization", a).expect(200)).body
        .orders,
    ).toEqual([]);
    const fresh = await call("view_cart", {});
    expect(fresh).toMatchObject({
      eligible: true,
      total: 286,
      remaining_budget: 14.25,
    });
    await call("add_to_cart", { operation: "clear" });
    expect((await read(a)).cart_budget).toBeNull();
    expect((await read(a)).effective).toEqual(profile);
  } finally {
    await client.close();
  }
}, 15000);

it("never mutates saved values or weakens a Jain profile", () => {
  const saved: Profile = { ...profile, diet: "jain" };
  const result = searchContext({
    profile: saved,
    limits: { diet: "nonveg", allergens: ["peanut", "soy"], budget: 800 },
    revision: 9,
    cap: "29999",
  });
  expect(result.effective).toEqual({
    ...saved,
    allergens: ["peanut", "soy"],
    budget: 299.99,
  });
  expect(saved.budget).toBe(500);
  expect(saved.allergens).toEqual(["peanut"]);
});
