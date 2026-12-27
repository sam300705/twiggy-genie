import { beforeAll, afterAll, it, expect } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import request from "supertest";
import { createApp } from "../../server/http/index.js";
import { migrate, seed, pool } from "../../server/db/index.js";
import { randomUUID } from "node:crypto";
import { digest } from "../../server/auth/index.js";
import { receipt } from "../../server/commerce/index.js";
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
beforeAll(async () => {
  if (!process.env.DATABASE_URL)
    throw Error("Use a disposable PostgreSQL DATABASE_URL");
  await migrate();
  await migrate();
  await seed();
}, 20000);
afterAll(async () => {
  await pool.end();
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
