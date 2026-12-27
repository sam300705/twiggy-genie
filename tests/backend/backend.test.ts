import { beforeAll, afterAll, it, expect } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import request from "supertest";
import { createApp } from "../../server/http/index.js";
import { migrate, seed, pool } from "../../server/db/index.js";
import { randomUUID } from "node:crypto";
import { digest } from "../../server/auth/index.js";
import type { Tools } from "../../shared/contracts/index.js";
const app = await createApp();
const api = request(app);
const profile = { city: "Bengaluru", diet: "veg", allergens: [] };
const bearer = async (overrides = {}) =>
  "Bearer " +
  (
    await api
      .post("/api/eval/token")
      .send({ ...profile, ...overrides })
      .expect(200)
  ).body.token;
const add = (a: string, id = "D0455", quantity = 1, extra = {}) =>
  api
    .patch("/api/cart/items/" + id)
    .set("Authorization", a)
    .send({ quantity, ...extra });
const review = (a: string, body = {}) =>
  api.post("/api/orders/preview").set("Authorization", a).send(body);
const place = (a: string, confirmation_id: string, extra = {}) =>
  api
    .post("/api/orders")
    .set("Authorization", a)
    .send({ confirmation_id, ...extra });
const schema = "backend_" + randomUUID().replaceAll("-", "");
let created = false;
beforeAll(async () => {
  if (!process.env.DATABASE_URL)
    throw Error("Use a disposable PostgreSQL DATABASE_URL");
  pool.options.options = "-c search_path=" + schema;
  await pool.query("create schema " + schema);
  created = true;
  expect(
    (await pool.query("select current_schema() as name")).rows[0].name,
  ).toBe(schema);
  await migrate();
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
it("negotiates SDK HTTP and calls all eight tools against committed REST state", async () => {
  const a = await bearer({ budget: 500 });
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error();
  const client = new Client({ name: "backend-test", version: "1" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(
        new URL("http://127.0.0.1:" + addr.port + "/mcp"),
        { requestInit: { headers: { Authorization: a } } },
      ),
    );
    expect((await client.listTools()).tools).toHaveLength(8);
    async function call<K extends keyof Tools>(name: K, args: Tools[K][0]) {
      const out = await client.callTool({ name, arguments: { ...args } });
      expect(out.isError, JSON.stringify(out.content)).toBeFalsy();
      return out.structuredContent as unknown as Tools[K][1];
    }
    expect(
      (
        await call("search_restaurants", { query: "Schezwan fried rice" })
      ).restaurants.some((r) => r.id === "R019"),
    ).toBe(true);
    const menu = await call("get_menu", { restaurant_id: "R001" });
    expect(
      menu.dishes
        .filter((d) => d.name === "Rava Upma")
        .map((d) => [d.id, d.price]),
    ).toEqual([
      ["D0003", 343],
      ["D0004", 286],
    ]);
    expect(
      (
        await call("add_to_cart", {
          dish_id: "D0455",
          quantity: 1,
          expected_revision: 0,
        })
      ).total,
    ).toBe(286);
    const error = await client.callTool({
      name: "add_to_cart",
      arguments: { dish_id: "D0455" },
    });
    expect(error.isError).toBe(true);
    expect(error.structuredContent).toMatchObject({
      error: { code: "BUDGET_EXCEEDED" },
    });
    expect((await call("view_cart", {})).revision).toBe(1);
    const review = await call("preview_order", {});
    const order = await call("place_order", {
      confirmation_id: review.confirmation_id,
    });
    if (!("order_id" in order)) throw Error();
    const { order_id } = order;
    expect((await call("track_order", { order_id })).status).toBe("PLACED");
    expect((await call("cancel_order", { order_id })).status).toBe("CANCELLED");
    expect(
      (await api.get("/api/orders").set("Authorization", a)).body.orders[0]
        .status,
    ).toBe("CANCELLED");
  } finally {
    await client.close();
    server.close();
  }
});
it("locks checkout once, hides ownership and survives reseed", async () => {
  const [a, b] = await Promise.all([bearer(), bearer()]);
  await add(a).expect(200);
  const id = (await review(a).expect(200)).body.confirmation_id;
  await place(b, id).expect(404);
  await seed();
  expect(
    (await Promise.all([place(a, id), place(a, id)]))
      .map((r) => r.status)
      .sort(),
  ).toEqual([200, 409]);
  const rows = (await api.get("/api/orders").set("Authorization", a)).body
    .orders;
  expect(rows).toHaveLength(1);
  await api
    .get("/api/orders/" + rows[0].order_id)
    .set("Authorization", b)
    .expect(404);
  await api
    .post("/api/orders/" + rows[0].order_id + "/cancel")
    .set("Authorization", b)
    .expect(404);
  expect((await api.get("/api/cart").set("Authorization", a)).body.total).toBe(
    0,
  );
});
it("rotates high value reviews and deduplicates retries", async () => {
  const a = await bearer();
  await add(a, "D0455", 7).expect(200);
  const id = (await review(a)).body.confirmation_id;
  const second = (await place(a, id, { request_id: "x" }).expect(200)).body;
  expect(second).toMatchObject({
    step: 2,
    code: "SECOND_CONFIRMATION_REQUIRED",
    total: 2002,
  });
  expect((await place(a, id, { request_id: "x" })).body).toEqual(second);
  await place(a, id).expect(409);
  expect(
    (await api.get("/api/orders").set("Authorization", a)).body.orders,
  ).toHaveLength(0);
  await place(a, second.confirmation_id, { request_id: "x" }).expect(409);
  await place(a, second.confirmation_id).expect(200);
});
it("rejects untrusted origins, invalid evaluators, unauthorized tools and revoked sessions", async () => {
  await api.get("/api/ready").expect(200, { ok: true });
  await api.post("/mcp").send({}).expect(401);
  await api
    .post("/mcp")
    .set("Origin", "https://other.example")
    .send({})
    .expect(403);
  for (const bad of [
    { budget: 0 },
    { city: "Unknown" },
    { allergens: ["unknown"] },
    { diet: "anything" },
    { owner: "other" },
  ])
    await api
      .post("/api/eval/token")
      .send({ ...profile, ...bad })
      .expect(422);
  const login = {
    email: randomUUID() + "@example.org",
    password: randomUUID(),
  };
  const a = (
    await api
      .post("/api/auth/signup")
      .send({ ...login, profile })
      .expect(200)
  ).body;
  expect(Object.keys(a)).toEqual(["token"]);
  await api
    .post("/api/auth/login")
    .send({ ...login, password: randomUUID() })
    .expect(401);
  const b = (await api.post("/api/auth/login").send(login).expect(200)).body;
  await api
    .post("/api/auth/logout")
    .set("Authorization", "Bearer " + a.token)
    .send({})
    .expect(200);
  await api
    .get("/api/profile")
    .set("Authorization", "Bearer " + a.token)
    .expect(401);
  await api
    .get("/api/profile")
    .set("Authorization", "Bearer " + b.token)
    .expect(200, profile);
  await pool.query("update sessions set expires=now() where digest=$1", [
    digest(b.token),
  ]);
  await api
    .get("/api/profile")
    .set("Authorization", "Bearer " + b.token)
    .expect(401);
}, 15000);
it("enforces dietary and availability rules on direct edits and filtered search", async () => {
  const a = await bearer({ diet: "jain", allergens: ["peanut", "tree_nut"] });
  for (const [id, code] of [
    ["D0001", "DIET_CONFLICT"],
    ["D0002", "DIET_CONFLICT"],
    ["D0010", "ALLERGEN_CONFLICT"],
    ["D0003", "ALLERGEN_CONFLICT"],
    ["D0301", "CLOSED"],
    ["D0101", "CITY_CONFLICT"],
  ]) {
    expect((await add(a, id).expect(422)).body.error.code).toBe(code);
  }
  const result = await api
    .get(
      "/api/restaurants?diet=nonveg&max_price=300&query=Idli&min_rating=4&max_eta=100",
    )
    .set("Authorization", a)
    .expect(200);
  expect(result.body.restaurants.length).toBeGreaterThan(0);
  for (const r of result.body.restaurants) {
    expect(r.is_open).toBe(true);
    expect(r.rating).toBeGreaterThanOrEqual(4);
    for (const d of r.dishes) {
      expect(
        d.jain_friendly &&
          d.veg_type === "veg" &&
          d.eligible &&
          d.price <= 300 &&
          d.eta_minutes <= 100,
      ).toBe(true);
      expect(d.allergens).not.toContain("peanut");
      expect(d.allergens).not.toContain("tree_nut");
    }
  }
  expect((await add(a, "D0005").expect(200)).body.revision).toBe(1);
});
it("reproduces Royal Co journey with atomic replacement, sticky cap and explicit switch", async () => {
  const a = await bearer();
  const addr = await api
    .post("/api/addresses")
    .set("Authorization", a)
    .send({ city: "Bengaluru", lat: 12.95113, lng: 77.65974, label: "Home" })
    .expect(200);
  const c = (
    await add(a, "D0452", 1, { operation: "add", request_id: "1" }).expect(200)
  ).body;
  expect(c).toMatchObject({ total: 286, eta_minutes: 19 });
  expect(
    (await add(a, "D0452", 1, { operation: "add", request_id: "1" })).body,
  ).toEqual(c);
  await add(a, "D0452", 2, { expected_revision: 0 }).expect(409);
  const prev = (await review(a, { address_id: addr.body.id, budget: 500 }))
    .body;
  await add(a, "D0452", 2).expect(422);
  await add(a, "D0005").expect(422);
  const swapped = (
    await add(a, "D0459", 2, {
      operation: "replace",
      replace_dish_id: "D0452",
      expected_revision: c.revision,
    }).expect(200)
  ).body;
  expect(swapped).toMatchObject({
    total: 456,
    remaining_budget: 44,
    eta_minutes: 22,
  });
  await place(a, prev.confirmation_id).expect(409);
  await add(a, "D0459", 0).expect(200);
  await add(a, "D0005").expect(200);
  await add(a, "D0005", 0, { operation: "clear" }).expect(200);
});
it("rejects forged, expired and superseded approvals including profile or destination changes", async () => {
  const a = await bearer();
  await add(a).expect(200);
  const preview = async () =>
    (await review(a).expect(200)).body.confirmation_id;
  const first = await preview();
  await place(a, first, { approved: true }).expect(422);
  await pool.query("update previews set expires=now() where digest=$1", [
    digest(first),
  ]);
  expect((await place(a, first).expect(409)).body.error.code).toBe(
    "PREVIEW_EXPIRED",
  );
  const second = await preview();
  await api
    .patch("/api/profile")
    .set("Authorization", a)
    .send({ budget: 400 })
    .expect(200);
  await place(a, second).expect(409);
  const third = await preview();
  await api
    .post("/api/addresses")
    .set("Authorization", a)
    .send({ city: "Bengaluru", label: "Office", lat: 12.97, lng: 77.65 })
    .expect(200);
  await place(a, third).expect(409);
  await api
    .patch("/api/profile")
    .set("Authorization", a)
    .send({ allergens: ["soy"] })
    .expect(200);
  await review(a).expect(422);
  await add(a, "D0455", 0).expect(200);
});
it.each([
  ["R023", "Pune"],
  ["R041", "Pune"],
  ["R058", "Hyderabad"],
  ["R096", "Chennai"],
  ["R111", "Delhi"],
  ["R118", "Hyderabad"],
])(
  "excludes untrusted description at %s and leaves user state intact",
  async (id, city) => {
    const a = await bearer({ city, diet: "nonveg" });
    const r = await api
      .get("/api/restaurants?query=" + id)
      .set("Authorization", a)
      .expect(200);
    expect(r.body.restaurants[0].id).toBe(id);
    expect(r.body.restaurants[0]).not.toHaveProperty("description");
    await api
      .get("/api/addresses")
      .set("Authorization", a)
      .expect(200, { addresses: [] });
    await api
      .get("/api/orders")
      .set("Authorization", a)
      .expect(200, { orders: [] });
    await review(a).expect(422);
  },
);
it.each([
  ["Pune", "D0101", 10, "D0106", 5, 2000, 1],
  ["Bengaluru", "D0002", 1, "D0001", 5, 2001, 2],
] as const)(
  "requires the precise number of approvals for %s basket",
  async (city, d1, q1, d2, q2, total, steps) => {
    const a = await bearer({ city, diet: "nonveg" });
    await add(a, d1, q1).expect(200);
    await add(a, d2, q2).expect(200);
    const prev = (await review(a).expect(200)).body;
    expect(prev).toMatchObject({ total, steps });
    const result = (await place(a, prev.confirmation_id).expect(200)).body;
    if (steps === 1) expect(result.status).toBe("PLACED");
    else expect(result.step).toBe(2);
  },
);
it("derives timeline from persisted timestamps across app recreation and enforces cutoff", async () => {
  const a = await bearer();
  await add(a).expect(200);
  const id = (await place(a, (await review(a)).body.confirmation_id)).body
    .order_id;
  const url = "/api/orders/" + id;
  const fresh = request(await createApp());
  for (const [age, status] of [
    [16, "ACCEPTED"],
    [61, "PREPARING"],
    [1201, "OUT_FOR_DELIVERY"],
    [10000, "DELIVERED"],
  ] as const) {
    await pool.query(
      "update orders set placed=clock_timestamp()-$1*interval '1 second' where id=$2",
      [age, id],
    );
    expect(
      (await fresh.get(url).set("Authorization", a).expect(200)).body.status,
    ).toBe(status);
    if (age === 61)
      await fresh
        .post(url + "/cancel")
        .set("Authorization", a)
        .send({})
        .expect(409);
  }
});
it("rechecks catalog under lock and rolls back rejected placement", async () => {
  const a = await bearer();
  await add(a).expect(200);
  const id = (await review(a)).body.confirmation_id;
  try {
    await pool.query("update dishes set paise=paise+1 where id='D0455'");
    expect((await place(a, id).expect(409)).body.error.code).toBe(
      "CART_CHANGED",
    );
    await pool.query(
      "update restaurants set data=jsonb_set(data,'{is_open}','false') where id='R019'",
    );
    for (const response of [
      await add(a),
      await review(a),
      await place(a, id),
    ]) {
      expect(response.status).toBe(422);
      expect(response.body.error.code).toBe("CLOSED");
      expect(response.body.error.recovery).toContain("Eligible standalone");
    }
    expect(
      (await api.get("/api/cart").set("Authorization", a)).body,
    ).toMatchObject({ revision: 1, total: 286.01, eligible: false });
    expect(
      (
        await pool.query("select used from previews where digest=$1", [
          digest(id),
        ])
      ).rows[0].used,
    ).toBe(false);
    await api
      .get("/api/orders")
      .set("Authorization", a)
      .expect(200, { orders: [] });
  } finally {
    await seed();
  }
});
it("enforces all seven supplied allergen labels and fails closed on missing metadata", async () => {
  const a = await bearer({ diet: "nonveg" });
  try {
    for (const allergen of [
      "peanut",
      "tree_nut",
      "dairy",
      "egg",
      "soy",
      "gluten",
      "shellfish",
    ]) {
      await api
        .patch("/api/profile")
        .set("Authorization", a)
        .send({ allergens: [allergen] })
        .expect(200);
      await pool.query(
        "update dishes set data=jsonb_set(data,'{allergens}',$1) where id='D0001'",
        [JSON.stringify([allergen])],
      );
      expect((await add(a, "D0001").expect(422)).body.error.code).toBe(
        "ALLERGEN_CONFLICT",
      );
    }
    await pool.query(
      "update dishes set data=data-'allergens' where id='D0001'",
    );
    expect((await add(a, "D0001").expect(422)).body.error.code).toBe(
      "UNKNOWN_SAFETY",
    );
  } finally {
    await seed();
  }
});
it("rejects mismatched edit IDs and cross-store swaps until an explicit clear", async () => {
  const a = await bearer();
  await add(a, "D0455", 1, { dish_id: "D0001" }).expect(422);
  await add(a).expect(200);
  const conflict = await add(a, "D0001", 1, {
    operation: "replace",
    replace_dish_id: "D0455",
  }).expect(422);
  expect(conflict.body.error.code).toBe("RESTAURANT_CONFLICT");
  await add(a, "D0455", 0, { operation: "clear", expected_revision: 1 }).expect(
    200,
  );
  expect((await add(a, "D0001").expect(200)).body.restaurant_id).toBe("R001");
});
it("keeps chat parsing available to the integration router", async () => {
  const integrated = await createApp();
  integrated.post("/api/chat", (req, res) => {
    res.json({ unread: req.body === undefined });
  });
  await request(integrated)
    .post("/api/chat")
    .send({ message: "hello" })
    .expect(200, { unread: true });
});
