import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createApp } from "../../server/http/index.js";
import { migrate, pool, seed } from "../../server/db/index.js";

const schema = "race_" + randomUUID().replaceAll("-", "");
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

it("shares one high-value approval sequence across concurrent REST and MCP retries", async () => {
  const server = (await createApp()).listen(0, "127.0.0.1");
  const client = new Client({ name: "checkout-race", version: "1" });
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("No TCP port");
    const api = request(server);
    const identity = async () => {
      const { body } = await api
        .post("/api/eval/token")
        .send({ city: "Bengaluru", diet: "veg", allergens: [] })
        .expect(200);
      return { Authorization: "Bearer " + body.token };
    };
    const owner = await identity();
    const other = await identity();
    await client.connect(
      new StreamableHTTPClientTransport(
        new URL("http://127.0.0.1:" + address.port + "/mcp"),
        { requestInit: { headers: owner } },
      ),
    );
    await api
      .patch("/api/cart/items/D0455")
      .set(owner)
      .send({ quantity: 7 })
      .expect(200);
    const preview = (
      await api.post("/api/orders/preview").set(owner).send({}).expect(200)
    ).body;
    expect(preview).toMatchObject({ total: 2002, steps: 2, step: 1 });

    const orders = async () =>
      (await api.get("/api/orders").set(owner).expect(200)).body.orders;
    async function race(confirmation_id: string) {
      const args = { confirmation_id, request_id: randomUUID() };
      const [rest, mcp] = await Promise.all([
        api.post("/api/orders").set(owner).send(args).expect(200),
        client.callTool({ name: "place_order", arguments: args }),
      ]);
      expect(mcp.isError).toBeFalsy();
      expect(mcp.structuredContent).toEqual(rest.body);
      // A receipt must stay private even when another owner knows both IDs.
      await api.post("/api/orders").set(other).send(args).expect(404);
      await api
        .post("/api/orders")
        .set(owner)
        .send({ ...args, request_id: randomUUID() })
        .expect(409);
      return rest.body;
    }
    const second = await race(preview.confirmation_id);
    expect(second).toMatchObject({
      code: "SECOND_CONFIRMATION_REQUIRED",
      step: 2,
    });
    expect(second.confirmation_id).not.toEqual(preview.confirmation_id);
    expect(await orders()).toEqual([]);
    const placed = await race(second.confirmation_id);
    expect(placed).toMatchObject({ order_id: expect.any(String), total: 2002 });
    expect(await orders()).toMatchObject([{ order_id: placed.order_id }]);
    expect(
      (await api.get("/api/cart").set(owner).expect(200)).body.items,
    ).toEqual([]);
  } finally {
    await client.close();
    server.close();
  }
}, 15000);
