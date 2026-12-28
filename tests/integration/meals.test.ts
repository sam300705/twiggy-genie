import type { AddMeal } from "../../shared/contracts/index.js";
import { sessionProfile } from "../../server/agent/limits.js";
import { authenticate } from "../../server/auth/index.js";

import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../../server/http/index.js";
import { migrate, pool, seed } from "../../server/db/index.js";

const schema = "meals_" + randomUUID().replaceAll("-", "");
let created = false;
beforeAll(async () => {
  if (!process.env.DATABASE_URL) throw Error("Use disposable PostgreSQL");
  pool.options.options = "-c search_path=" + schema;
  await pool.query("create schema " + schema);
  created = true;
  expect(
    (await pool.query("select current_schema() as name")).rows[0].name,
  ).toBe(schema);
  await migrate();
  await seed();
}, 20000);

afterAll(async () => {
  try {
    if (created) await pool.query("drop schema " + schema + " cascade");
  } finally {
    await pool.end();
  }
});

const api = request(await createApp());
const path = "/api/cart/meal";
async function login(extra = {}) {
  const { body } = await api
    .post("/api/eval/token")
    .send({ city: "Bengaluru", diet: "veg", allergens: [], ...extra })
    .expect(200);
  return { Authorization: "Bearer " + body.token };
}
const meal = (): AddMeal => ({
  request_id: randomUUID(),
  restaurant_id: "R019",
  expected_revision: 0,
  items: [
    { dish_id: "D0452", quantity: 1, price: 286 },
    { dish_id: "D0459", quantity: 1, price: 228 },
  ],
});
async function untouched(auth: { Authorization: string }) {
  const { body } = await api.get("/api/cart").set(auth).expect(200);
  expect(body).toMatchObject({ revision: 0, total: 0, items: [] });
  expect((await api.get("/api/orders").set(auth)).body.orders).toEqual([]);
}

it("rejects unauthorized and cross-origin changes", async () => {
  await api.post(path).send(meal()).expect(401);
  const auth = await login();
  await api
    .post(path)
    .set(auth)
    .set("Origin", "https://other.example")
    .send(meal())
    .expect(403);
  await untouched(auth);
});

it.each([
  ["budget", { budget: 513.99 }, "BUDGET_EXCEEDED"],
  ["saved allergy", { allergens: ["soy"] }, "ALLERGEN_CONFLICT"],
  ["diet", { diet: "jain" }, "DIET_CONFLICT"],
  ["wrong city", { city: "Pune" }, "CITY_CONFLICT"],
] as const)("rejects %s before changing any line", async (_, profile, code) => {
  const auth = await login(profile);
  const res = await api.post(path).set(auth).send(meal()).expect(422);
  expect(res.body.error.code).toBe(code);
  await untouched(auth);
});

it("applies temporary restrictions even when the cart revision is unchanged", async () => {
  const auth = await login();
  const identity = await authenticate(auth.Authorization);
  await sessionProfile(identity, "सोया के बिना चावल");
  await api.post(path).set(auth).send(meal()).expect(422);
  await untouched(auth);
  await sessionProfile(identity, "reset search");
  await api.post(path).set(auth).send(meal()).expect(200);
});

it("rejects stale quotes, mixed stores, unknown items, invalid quantities and untrusted fields", async () => {
  const auth = await login();
  const m = meal();
  const [a, b] = m.items;
  for (const [patch, status] of [
    [{ expected_revision: 1 }, 409],
    [{ restaurant_id: "R001" }, 409],
    [{ items: [a, { ...b, price: 227 }] }, 409],
    [{ items: [a, { ...b, dish_id: "D0001" }] }, 422],
    [{ items: [a, { ...b, dish_id: "D9999" }] }, 404],
    [{ items: [a] }, 422],
    [{ items: [a, a] }, 422],
    [{ items: [a, { ...b, quantity: 0 }] }, 422],
    [{ items: [a, { ...b, quantity: 1.5 }] }, 422],
    [{ items: [a, { ...b, quantity: 100 }] }, 422],
    [{ items: [a, { ...b, eligible: true }] }, 422],
    [{ total: 1 }, 422],
    [{ request_id: "" }, 422],
  ] as const) {
    await api
      .post(path)
      .set(auth)
      .send({ ...m, ...patch })
      .expect(status);
    await untouched(auth);
  }
});

it("serializes duplicate submissions and scopes receipts to the owner", async () => {
  const auth = await login({ budget: 514 });
  const m = meal();
  const submit = () => api.post(path).set(auth).send(m).expect(200);
  const [a, b] = await Promise.all([submit(), submit()]);
  expect(a.headers["x-request-id"]).toMatch(/^[a-f0-9-]{36}$/);
  expect(a.headers["x-request-id"]).not.toBe(b.headers["x-request-id"]);
  expect(a.headers["server-timing"]).toMatch(/^meal;dur=\d+\.\d$/);
  expect(a.body).toEqual(b.body);
  expect(a.body).toMatchObject({
    revision: 1,
    total: 514,
    remaining_budget: 0,
    items: m.items,
  });
  expect(a.body).not.toHaveProperty("confirmation_id");
  const other = await login({ budget: 100 });
  await api.post(path).set(other).send(m).expect(422);
  await untouched(other);
  await api
    .post(path)
    .set(auth)
    .send({ ...m, expected_revision: 1 })
    .expect(409);
  const duplicate = await api
    .post(path)
    .set(auth)
    .send({ ...meal(), expected_revision: 1 })
    .expect(409);
  expect(duplicate.body.error.code).toBe("CART_NOT_EMPTY");
  expect((await api.get("/api/cart").set(auth)).body).toEqual(a.body);
  expect((await api.get("/api/orders").set(auth)).body.orders).toEqual([]);
});

it("allows a single winner among different requests at one revision", async () => {
  const auth = await login();
  const results = await Promise.all(
    [meal(), meal()].map((m) => api.post(path).set(auth).send(m)),
  );
  expect(results.map((x) => x.status).sort()).toEqual([200, 409]);
  expect((await api.get("/api/cart").set(auth)).body).toMatchObject({
    revision: 1,
    total: 514,
  });
});

it("requires normal review and two explicit approvals above ₹2000", async () => {
  const auth = await login();
  const m = meal();
  m.items[0].quantity = 7;
  const { body } = await api.post(path).set(auth).send(m).expect(200);
  expect(body.total).toBe(2230);
  const bill = (
    await api
      .post("/api/orders/preview")
      .set(auth)
      .send({ expected_revision: 1 })
      .expect(200)
  ).body;
  expect(bill.steps).toBe(2);
  const approve = (confirmation_id: string) =>
    api.post("/api/orders").set(auth).send({ confirmation_id }).expect(200);
  const second = (await approve(bill.confirmation_id)).body;
  expect(second.step).toBe(2);
  expect((await api.get("/api/orders").set(auth)).body.orders).toEqual([]);
  await approve(second.confirmation_id);
  expect((await api.get("/api/orders").set(auth)).body.orders).toHaveLength(1);
  await api.post(path).set(auth).send(m).expect(200);
  expect((await api.get("/api/cart").set(auth)).body.items).toEqual([]);
});

it("rejects a menu price change even when the combined total stays the same", async () => {
  const auth = await login({ budget: 514 });
  const submitted = meal();
  // Change current inventory, keeping the customer's request untouched.
  const shift =
    "update dishes set paise = paise + case id when 'D0452' then $1::int else -$1::int end where id in ('D0452','D0459')";
  await pool.query(shift, [100]);
  try {
    const res = await api.post(path).set(auth).send(submitted).expect(409);
    expect(res.body.error.code).toBe("MEAL_CHANGED");
    await untouched(auth);
  } finally {
    await pool.query(shift, [-100]);
  }
});

it("serializes a meal against a competing single-item edit without mixing carts", async () => {
  const auth = await login();
  const [bundle, single] = await Promise.all([
    api.post(path).set(auth).send(meal()),
    api
      .patch("/api/cart/items/D0451")
      .set(auth)
      .send({ quantity: 1, expected_revision: 0, request_id: randomUUID() }),
  ]);
  expect([bundle.status, single.status].sort()).toEqual([200, 409]);
  const winner = bundle.status === 200 ? bundle : single;
  const cart = (await api.get("/api/cart").set(auth).expect(200)).body;
  expect(cart).toEqual(winner.body);
  expect(cart.revision).toBe(1);
  expect(cart.total).toBe(bundle.status === 200 ? 514 : 286);
  expect(
    (await api.get("/api/orders").set(auth).expect(200)).body.orders,
  ).toEqual([]);
});
