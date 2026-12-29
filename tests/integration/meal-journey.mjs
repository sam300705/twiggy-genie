// Exercise the actual Vercel bundle with its own loopback-only schema. No mocked suggestions.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import express from "express";
import pg from "pg";
import { chromium, expect } from "@playwright/test";

const db = new URL(process.env.DATABASE_URL);
const local = ["127.0.0.1", "localhost"];
assert(local.includes(db.hostname));
for (const [key, value] of db.searchParams)
  assert(key === "host" && (local.includes(value) || value.startsWith("/")));
const schema = "journey_" + randomUUID().replaceAll("-", "");
const admin = new pg.Client({ connectionString: db.href });
await admin.connect();
await admin.query("CREATE SCHEMA " + schema);
let browser, server;
try {
  db.searchParams.set("options", "-c search_path=" + schema);
  Object.assign(process.env, {
    DATABASE_URL: db.href,
    VERCEL: "1",
    VERCEL_ENV: "production",
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "",
  });
  const { default: handler } = await import("../../api/index.mjs");
  const app = express();
  app.use(express.static("web/dist"));
  let output = "";
  app.post("/api/chat", (_req, res, next) => {
    output = "";
    const write = res.write.bind(res);
    res.write = (chunk, ...args) => {
      output += String(chunk);
      return write(chunk, ...args);
    };
    next();
  });
  app.use(handler);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  process.env.APP_ORIGIN = origin;
  process.env.MCP_URL = origin + "/mcp";
  const health = await fetch(origin + "/api/ready");
  assert.equal(health.status, 200);
  assert.equal((await health.json()).ok, true);
  await admin.query("SET search_path TO " + schema);
  assert.equal(
    (await admin.query("select current_schema() as s")).rows[0].s,
    schema,
  );

  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  const button = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const ready = () =>
    expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
      timeout: 12000,
    });
  const add = button(/^Add meal 1\b/i);
  const mealPath = "/api/cart/meal";
  const writes = [];
  page.on("request", (req) => {
    if (
      req.method() !== "GET" &&
      new URL(req.url()).pathname.startsWith("/api/cart/")
    )
      writes.push(new URL(req.url()).pathname);
  });
  let headers;
  async function login() {
    const issued = page.waitForResponse(origin + "/api/eval/token");
    await button("Explore demo").click();
    headers = {
      authorization: "Bearer " + (await (await issued).json()).token,
    };
    await button("Use city centre").click();
    await ready();
  }
  async function get(path) {
    const r = await fetch(origin + "/api/" + path, {
      headers,
      redirect: "error",
    });
    assert.equal(r.status, 200);
    return r.json();
  }
  const prompt = "rice and noodles for two under ₹600 at Royal Co 19";
  async function send(message) {
    await page.getByLabel("Message Genie").fill(message);
    const result = page.waitForResponse(origin + "/api/chat");
    await button("Send").click();
    const response = await result;
    assert.equal(response.status(), 200);
    await ready();
    const frames = output.trim().split(/\r?\n\r?\n/);
    assert.match(frames.at(-1), /^event: done/);
    assert(!frames.some((f) => f.startsWith("event: error")));
    const tools = frames.filter((f) => f.startsWith("event: tool_started"));
    assert(tools.length <= 10);
    const meals = frames.filter((f) => f.startsWith("event: meal_suggestions"));
    assert(meals.length <= 1);
    return meals.length ? JSON.parse(meals[0].match(/^data: (.+)$/m)[1]) : null;
  }
  async function plan(message = prompt) {
    const event = await send(message);
    assert(
      event && event.meals.length > 0 && event.meals.length <= 3,
      "expected real meal suggestions",
    );
    const cart = await get("cart");
    assert.equal(cart.revision, event.cart_revision);
    assert.equal(cart.items.length, 0);
    for (const meal of event.meals) {
      assert.equal(meal.restaurant_id, "R019");
      assert.equal(meal.restaurant_name, "Royal Co 19");
      assert(meal.total <= 600);
      assert.equal(meal.items.length, 2);
      assert.equal(new Set(meal.items.map((x) => x.dish_id)).size, 2);
      assert(meal.items.some((x) => /rice/i.test(x.name)));
      assert(meal.items.some((x) => /noodles/i.test(x.name)));
      let paise = 0;
      let prep = 0;
      for (const line of meal.items) {
        const {
          rows: [record],
        } = await admin.query("SELECT data, paise FROM dishes WHERE id = $1", [
          line.dish_id,
        ]);
        const dish = record.data;
        assert.equal(dish.restaurant_id, meal.restaurant_id);
        assert.equal(dish.veg_type, "veg");
        assert.equal(line.name, dish.name);
        assert.equal(line.spice_level, dish.spice_level);
        assert.deepEqual(line.allergens, dish.allergens);
        assert.equal(line.quantity, 1);
        assert.equal(Math.round(line.price * 100), record.paise);
        paise += line.quantity * record.paise;
        prep = Math.max(prep, dish.prep_minutes);
      }
      // Royal Co 19 is a 24-minute simulated trip from Bengaluru centre.
      assert.equal(meal.eta_minutes, prep + 24);
      assert.equal(meal.total, paise / 100);
    }
    await expect(add).toBeEnabled();
    return event.meals[0];
  }
  const violations = [];
  async function scan(screen) {
    const findings = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      // Keep only selectors and rule IDs, never user content or credentials.
      return result.violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((n) => n.target),
      }));
    });
    console.log("axe", screen, JSON.stringify(findings));
    violations.push(...findings);
  }
  await page.goto(origin);
  await page.addScriptTag({
    path: createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  });
  await button("Explore demo").waitFor();
  await scan("home");
  await login();
  const saved = await get("profile");
  await plan();
  await scan("meal options");
  assert.equal(await send("बिना सोया"), null);
  await expect(add).toHaveCount(0);
  assert.equal(await send("aur sasta"), null);
  await send("reset search");
  assert.deepEqual(await get("profile"), saved);
  const stale = await plan(
    "do logon ke liye rice aur noodles at Royal Co 19 under ₹600",
  );
  assert.equal(writes.length, 0);
  const before = await get("cart");
  const movePrice = (change) =>
    admin.query("UPDATE dishes SET paise = paise + $1 WHERE id=$2", [
      change,
      stale.items[0].dish_id,
    ]);
  await movePrice(100);
  try {
    const rejected = page.waitForResponse(origin + mealPath);
    await add.click();
    assert.equal((await rejected).status(), 409);
    await ready();
    assert.deepEqual(await get("cart"), before);
    await expect(add).toHaveCount(0);
  } finally {
    await movePrice(-100);
  }
  console.log(
    "PASS bundled planning, language switch, reset and real price drift",
  );

  async function recover() {
    if (await page.getByRole("dialog").isVisible())
      await page.keyboard.press("Escape");
    if (await button("Refresh").isVisible()) {
      await button("Refresh").click();
      await ready();
    }
  }
  await recover();
  const meal = await plan();
  let receipt;
  await page.route(
    "**/api/cart/meal",
    async (route) => {
      // Lose the response after the real database commit, never the request.
      const response = await route.fetch({ maxRetries: 0 });
      receipt = await response.json();
      await route.abort("failed");
    },
    { times: 1 },
  );
  await add.evaluate((el) => {
    el.click();
    el.click();
  });
  await ready();
  await expect.poll(() => receipt?.revision).toBe(before.revision + 1);
  await recover();
  await expect(button(/Your cart/)).toContainText(String(meal.total));
  await expect(add).toHaveCount(0);
  const cart = await get("cart");
  assert.equal(cart.revision, before.revision + 1);
  assert.equal(cart.total, meal.total);
  assert.equal(cart.eta_minutes, meal.eta_minutes);
  assert.equal(cart.items.length, 2);
  for (const line of cart.items)
    assert(
      meal.items.some(
        (x) =>
          x.dish_id === line.dish_id &&
          x.price === line.price &&
          x.quantity === line.quantity &&
          x.name === line.name,
      ),
    );
  assert.deepEqual(writes, [mealPath, mealPath]);
  assert.equal((await get("orders")).orders.length, 0);
  console.log(
    "PASS one atomic edit after duplicate activation and lost response",
  );
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible()) await page.keyboard.press("Escape");
  assert.equal(await send(prompt), null);
  assert.equal(await send("yes"), null);
  assert.deepEqual(await get("cart"), cart);
  await button(/Your cart/).click();
  await button(/Review order/).click();
  await ready();
  assert.equal((await get("orders")).orders.length, 0);
  await scan("review");
  await button(new RegExp("Confirm ₹" + cart.total)).click();
  await ready();
  await expect(dialog).toContainText("PLACED");
  assert.equal((await get("orders")).orders.length, 1);
  await expect(dialog).toContainText("Simulated delivery");
  await expect(dialog.locator('[aria-current="step"]')).toContainText("Placed");
  await scan("tracking");
  const refreshOrders = button("Refresh orders");
  const cancelOrder = button("Cancel order");
  const edits = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") edits.push(new URL(request.url()).pathname);
  });
  await page.route(
    "**/api/orders",
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: { code: "UNAVAILABLE", message: "Retry" } },
      }),
    { times: 1 },
  );
  await refreshOrders.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toContainText("Updates unavailable");
  await expect(cancelOrder).toHaveCount(0);
  await refreshOrders.click();
  await expect(cancelOrder).toBeVisible();
  await expect(refreshOrders).toBeFocused();
  page.once("dialog", (d) => d.dismiss());
  await cancelOrder.click();
  assert.deepEqual(edits, []);
  assert.equal((await get("orders")).orders.length, 1);
  page.once("dialog", (d) => d.accept());
  await button("Cancel order").click();
  await ready();
  await expect(dialog).toContainText("CANCELLED");
  await refreshOrders.click();
  await ready();
  await expect(cancelOrder).toHaveCount(0);
  await scan("cancelled");
  await expect(dialog.locator('[aria-current="step"]')).toHaveCount(0);
  assert.equal(edits.length, 1);
  assert.match(edits[0], /^\/api\/orders\/[^/]+\/cancel$/);
  console.log(
    "PASS order refresh, failed read, keyboard recovery, dismissal and one cancellation",
  );
  await page.keyboard.press("Escape");
  await button("Profile").click();
  await button("Sign out").click();
  await login();
  assert.equal((await get("orders")).orders.length, 0);
  assert.equal((await get("cart")).items.length, 0);
  await expect(add).toHaveCount(0);
  assert.deepEqual(errors, []);
  assert.deepEqual(violations, []);
  console.log(
    "PASS nonempty cart, no bare approval, review, explicit checkout, cancellation and re-login",
  );
} finally {
  await browser?.close();
  server?.close();
  server?.closeAllConnections();
  await admin.query("DROP SCHEMA " + schema + " CASCADE");
  await admin.end();
}
