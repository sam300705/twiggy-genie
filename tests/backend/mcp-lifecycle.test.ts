import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { isDeepStrictEqual } from "node:util";
import { afterAll, beforeAll, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { AjvJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/ajv";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { createApp } from "../../server/http/index.js";
import { migrate, pool, seed } from "../../server/db/index.js";
import type { Tools } from "../../shared/contracts/index.js";

const schema = "sdk_" + randomUUID().replaceAll("-", "");
let created = false;
let server: Server;
let origin: string;
const clients: Client[] = [];

beforeAll(async () => {
  if (!process.env.DATABASE_URL)
    throw Error("Use a disposable local PostgreSQL database");
  pool.options.options = "-c search_path=" + schema;
  await pool.query("create schema " + schema);
  created = true;
  expect(
    (await pool.query("select current_schema() as active")).rows[0].active,
  ).toBe(schema);
  await migrate();
  await seed();
  server = (await createApp()).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw Error("Expected loopback port");
  origin = "http://127.0.0.1:" + address.port;
}, 20000);

afterAll(async () => {
  try {
    await Promise.all(clients.map((c) => c.close()));
  } finally {
    server?.close();
    try {
      if (created) await pool.query("drop schema " + schema + " cascade");
    } finally {
      await pool.end();
    }
  }
});

// Keep the wire contract independent of the server’s schema definitions.
const required = {
  search_restaurants: [],
  get_menu: ["restaurant_id"],
  add_to_cart: [],
  view_cart: [],
  preview_order: [],
  place_order: ["confirmation_id"],
  track_order: ["order_id"],
  cancel_order: ["order_id"],
} satisfies Record<keyof Tools, string[]>;
type Tool = keyof Tools;

async function evaluator(budget: number) {
  const issued = await fetch(origin + "/api/eval/token", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      city: "Bengaluru",
      diet: "veg",
      allergens: [],
      budget,
    }),
  });
  expect(issued.status).toBe(200);
  const headers = { Authorization: "Bearer " + (await issued.json()).token };
  const client = new Client({
    name: "independent-sdk-lifecycle",
    version: "1",
  });
  clients.push(client);
  await client.connect(
    new StreamableHTTPClientTransport(new URL(origin + "/mcp"), {
      requestInit: { headers, redirect: "error" },
    }),
  );
  expect(client.getServerCapabilities()?.tools).toBeDefined();
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name).sort()).toEqual(Object.keys(required).sort());
  const validator = new AjvJsonSchemaValidator();
  const schemas = new Map(
    tools.map((t) => {
      expect(t.inputSchema.type).toBe("object");
      expect(t.inputSchema.required ?? []).toEqual(required[t.name as Tool]);
      expect(t.outputSchema?.type).toBe("object");
      const input = validator.getValidator(t.inputSchema);
      const output = validator.getValidator(t.outputSchema!);
      expect(input({ owner: "another account" }).valid).toBe(false);
      expect(output({}).valid).toBe(false);
      return [t.name, { input, output }];
    }),
  );

  async function exchange(
    name: Tool,
    args: Record<string, unknown>,
    error?: string,
  ) {
    const { input, output } = schemas.get(name)!;
    expect(input(args).valid, name + " input").toBe(error !== "INVALID_INPUT");
    const result = CallToolResultSchema.parse(
      await client.callTool({ name, arguments: args }),
    );
    expect(!!result.isError, name + " error flag").toBe(!!error);
    const data = result.structuredContent;
    expect(output(data).valid, name + " output").toBe(true);
    // Check both content channels without putting confirmation IDs into failure logs.
    const [content] = result.content;
    expect(result.content).toHaveLength(1);
    if (content.type !== "text") throw Error("Missing JSON text");
    expect(isDeepStrictEqual(JSON.parse(content.text), data)).toBe(true);
    if (error) expect(data?.error).toMatchObject({ code: error });
    return data;
  }
  return {
    async call<K extends Tool>(name: K, args: Tools[K][0]) {
      return (await exchange(name, { ...args })) as unknown as Tools[K][1];
    },
    reject: (name: Tool, args: Record<string, unknown>, code: string) =>
      exchange(name, args, code),
    async orders() {
      const response = await fetch(origin + "/api/orders", { headers });
      expect(response.status).toBe(200);
      return (await response.json()).orders;
    },
  };
}

it("executes all eight advertised tools over HTTP, isolates owners and deduplicates placement", async () => {
  const owner = await evaluator(600),
    other = await evaluator(600);
  const search = await owner.call("search_restaurants", {
    query: "Royal Co 19",
  });
  const restaurant = search.restaurants.find(
    (r) => r.name === "Royal Co 19" && r.is_open,
  )!;
  const menu = await owner.call("get_menu", { restaurant_id: restaurant.id });
  const dish = menu.dishes.find((d) => d.id === "D0455" && d.eligible)!;
  expect(restaurant.dishes).toContainEqual(dish);
  const edit = {
    dish_id: dish.id,
    quantity: 1,
    expected_revision: 0,
    request_id: randomUUID(),
  };
  await owner.reject("add_to_cart", { ...edit, total: 1 }, "INVALID_INPUT");
  const cart = await owner.call("add_to_cart", edit);
  expect(cart).toMatchObject({ total: dish.price, revision: 1 });
  expect(await owner.call("add_to_cart", edit)).toEqual(cart);
  await owner.reject(
    "add_to_cart",
    { ...edit, request_id: randomUUID() },
    "CART_CHANGED",
  );
  expect(await owner.call("view_cart", {})).toEqual(cart);
  expect((await other.call("view_cart", {})).items).toEqual([]);
  const review = await owner.call("preview_order", {
    expected_revision: cart.revision,
  });
  expect(review).toMatchObject({
    step: 1,
    steps: 1,
    total: cart.total,
    items: cart.items,
  });
  const approval = {
    confirmation_id: review.confirmation_id,
    request_id: randomUUID(),
  };
  const inaccessible = await other.reject("place_order", approval, "NO_MATCH");
  expect(
    isDeepStrictEqual(
      inaccessible,
      await other.reject(
        "place_order",
        { confirmation_id: randomUUID() },
        "NO_MATCH",
      ),
    ),
  ).toBe(true);
  expect(await owner.orders()).toEqual([]);

  // Simulate a deliberate approval followed by a transport retry.
  const [order, retry] = await Promise.all([
    owner.call("place_order", approval),
    owner.call("place_order", approval),
  ]);
  if (!("order_id" in order))
    throw Error("Expected an order after explicit confirmation");
  expect(retry).toEqual(order);
  expect(await owner.orders()).toEqual([order]);
  expect((await owner.call("view_cart", {})).items).toEqual([]);
  const ref = { order_id: order.order_id };
  for (const name of ["track_order", "cancel_order"] as const) {
    const hidden = await other.reject(name, ref, "NO_MATCH");
    const unknown = await other.reject(
      name,
      { order_id: randomUUID() },
      "NO_MATCH",
    );
    expect(isDeepStrictEqual(hidden, unknown)).toBe(true);
  }
  expect(await other.orders()).toEqual([]);
  expect((await owner.call("track_order", ref)).cancellable).toBe(true);
  const cancelled = await owner.call("cancel_order", ref);
  expect(cancelled.status).toBe("CANCELLED");
  expect(await owner.call("track_order", ref)).toEqual(cancelled);
  expect(await owner.orders()).toEqual([cancelled]);
}, 20000);

it("requires a new approval and request ID above ₹2,000, even on retries", async () => {
  const owner = await evaluator(2100);
  const cart = await owner.call("add_to_cart", {
    dish_id: "D0455",
    quantity: 7,
  });
  expect(cart.total).toBe(2002);
  const review = await owner.call("preview_order", {
    expected_revision: cart.revision,
  });
  expect(review.steps).toBe(2);
  const first = {
    confirmation_id: review.confirmation_id,
    request_id: randomUUID(),
  };
  const second = await owner.call("place_order", first);
  if (!("confirmation_id" in second))
    throw Error("First approval placed an order");
  expect(second).toMatchObject({
    code: "SECOND_CONFIRMATION_REQUIRED",
    step: 2,
    total: cart.total,
    items: cart.items,
  });
  expect(second.confirmation_id === first.confirmation_id).toBe(false);
  expect(
    isDeepStrictEqual(await owner.call("place_order", first), second),
  ).toBe(true);
  await owner.reject(
    "place_order",
    { confirmation_id: first.confirmation_id },
    "ALREADY_USED",
  );
  await owner.reject(
    "place_order",
    { ...first, confirmation_id: second.confirmation_id },
    "REQUEST_CONFLICT",
  );
  expect(await owner.orders()).toEqual([]);
  expect(await owner.call("view_cart", {})).toEqual(cart);
  const final = {
    confirmation_id: second.confirmation_id,
    request_id: randomUUID(),
  };
  const order = await owner.call("place_order", final);
  expect(order).toHaveProperty("order_id");
  expect(await owner.call("place_order", final)).toEqual(order);
  expect(await owner.orders()).toEqual([order]);
}, 20000);

// Inject catalog drift only into this suite's private schema. A bad line
// must not invalidate the rest of a menu or be treated as an empty label list.
it("quarantines malformed menu data and rechecks an existing review before placement", async () => {
  const user = await evaluator(500);
  const store = { restaurant_id: "R001" };
  const dish = "D0001";
  const original = (
    await pool.query("select data from dishes where id=$1", [dish])
  ).rows[0].data;
  const menu = async () => (await user.call("get_menu", store)).dishes;
  const valid = (await menu()).find((d) => d.id === dish);
  expect(valid).toMatchObject({ eligible: true, allergens: [] });
  const cart = await user.call("add_to_cart", { dish_id: dish, quantity: 1 });
  const review = await user.call("preview_order", {
    expected_revision: cart.revision,
  });
  const update = async (data: unknown) =>
    pool.query("update dishes set data=$1 where id=$2", [
      JSON.stringify(data),
      dish,
    ]);
  try {
    for (const patch of [
      { allergens: undefined },
      { allergens: null },
      { allergens: "soy" },
      { allergens: [null] },
      { allergens: ["egg", "unknown"] },
      { allergens: ["soy", "soy"] },
      { veg_type: "unknown" },
      { jain_friendly: null },
    ]) {
      await update({ ...original, ...patch });
      const dishes = await menu();
      expect(dishes.length).toBeGreaterThan(0);
      expect(dishes.some((d) => d.id === dish)).toBe(false);
      expect(
        (await user.call("search_restaurants", { query: dish })).restaurants,
      ).toEqual([]);
      expect(await user.call("view_cart", {})).toMatchObject({
        eligible: false,
        revision: cart.revision,
      });
      await user.reject(
        "add_to_cart",
        { dish_id: dish, quantity: 1 },
        "UNKNOWN_SAFETY",
      );
      await user.reject("preview_order", {}, "UNKNOWN_SAFETY");
      await user.reject(
        "place_order",
        { confirmation_id: review.confirmation_id },
        "UNKNOWN_SAFETY",
      );
    }
    expect(await user.orders()).toEqual([]);
  } finally {
    await update(original);
  }
  expect(await user.call("view_cart", {})).toEqual(cart);
}, 20000);

it("refuses unsafe persisted preferences without stranding an existing order", async () => {
  const user = await evaluator(500);
  await user.call("add_to_cart", { dish_id: "D0455", quantity: 1 });
  const review = await user.call("preview_order", {});
  const order = await user.call("place_order", {
    confirmation_id: review.confirmation_id,
  });
  if (!("order_id" in order)) throw Error("Expected an order");
  const ref = { order_id: order.order_id };
  const owner = "(select owner from orders where id=$1)";
  const profile = async (value: unknown) =>
    pool.query(
      "update customers set profile=jsonb_set(profile,'{allergens}',$2::jsonb) where id=" +
        owner,
      [order.order_id, JSON.stringify(value)],
    );
  const limits = async (value: unknown) =>
    pool.query("update sessions set search_limits=$2 where owner=" + owner, [
      order.order_id,
      JSON.stringify(value),
    ]);
  try {
    for (const bad of [null, ["unrecognized"], "soy"]) {
      await profile(bad);
      await user.reject("search_restaurants", {}, "UNKNOWN_SAFETY");
      await user.reject("add_to_cart", { dish_id: "D0455" }, "UNKNOWN_SAFETY");
    }
    await profile([]);
    for (const bad of [
      { diet: "unsupported" },
      { allergens: null },
      { allergens: ["unrecognized"] },
    ]) {
      await limits(bad);
      await user.reject(
        "get_menu",
        { restaurant_id: "R019" },
        "UNKNOWN_SAFETY",
      );
      await user.reject("preview_order", {}, "UNKNOWN_SAFETY");
    }
    expect((await user.call("track_order", ref)).cancellable).toBe(true);
    expect((await user.call("cancel_order", ref)).status).toBe("CANCELLED");
  } finally {
    await profile([]);
    await limits({});
  }
  expect((await user.call("view_cart", {})).items).toEqual([]);
}, 15000);
