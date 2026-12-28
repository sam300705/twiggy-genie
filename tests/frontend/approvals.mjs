// Independent Chromium regression. Use a disposable loopback server only.
import { expect } from "@playwright/test";
import { launch, origin, setup } from "./meal-browser.mjs";
import cases from "../../handoff/twiggy_genie_v1/intents.json" with { type: "json" };
import dishes from "../../handoff/twiggy_genie_v1/dishes.json" with { type: "json" };

const browser = await launch();
async function journey(id, width) {
  const { profile, text, expect: rules } = cases.find((c) => c.id === id);
  const { page, button, dialog, input, idle, tab, reflow, close, writes } =
    await setup(browser, width);
  const key = (k) => page.keyboard.press(k);
  const reply = page.locator(".history .message").last();
  const send = async (message) => {
    await input.fill(message);
    await key("Enter");
    await idle();
  };
  // Only substitute the demo's default profile. Use real replies and controls.
  await page.route(
    "**/api/eval/token",
    (r) => r.continue({ postData: JSON.stringify(profile) }),
    { times: 1 },
  );
  const auth = page.waitForRequest("**/api/profile");
  await page.goto(origin);
  await button("Explore demo").click();
  await button("Use city centre").click();
  await idle();
  const headers = {
    Authorization: await (await auth).headerValue("authorization"),
    Origin: origin,
  };
  const read = async (path) => {
    const response = await page.request.get(origin + "/api/" + path, {
      headers,
    });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const assertEmptyHistory = async () =>
    expect((await read("orders")).orders).toEqual([]);
  const approvals = [];
  page.on("request", (req) => {
    if (req.url() === origin + "/api/chat" && req.postDataJSON().approve)
      approvals.push(req.postDataJSON().approve);
  });
  try {
    expect(await read("profile")).toMatchObject(profile);
    const empty = await read("cart");
    expect(empty.items).toEqual([]);
    await send(text);
    if (id === 15 || id === 29) {
      await expect(reply).toContainText("No verified match");
      await expect(button(/^Add /)).toHaveCount(0);
      await button(/Draft “Show any dishes”/).click();
      await expect(input).toBeFocused();
      await expect(input).toHaveValue("Show any dishes");
      await input.press("End");
      await input.pressSequentially(" for two");
      await key("Enter");
      await idle();
    }
    await assertEmptyHistory();
    expect(await read("cart")).toEqual({
      ...empty,
      remaining_budget: id === 1 ? 300 : empty.remaining_budget,
    });
    const first = reply.locator(".choice").first();
    const add = first.getByRole("button", { name: /^Add / });
    const dishId = (await add.innerText()).match(/D\d{4}/)[0];
    const dish = dishes.find((d) => d.id === dishId);
    const qty = text.includes("for two") ? 2 : 1;
    const total = dish.price * qty;
    await expect(add).toHaveAccessibleName(
      qty === 1 ? "Add " + dishId : "Add 2 " + dishId,
    );
    await expect(first).toContainText(dish.name);
    await expect(first).toContainText(
      "Allergens: " + (dish.allergens.join(", ") || "none listed"),
    );
    expect(
      dish.allergens.some(
        (a) => profile.allergens.includes(a) || rules.no_allergen === a,
      ),
    ).toBe(false);
    expect(total).toBeLessThanOrEqual(
      rules.max_total ?? profile.budget ?? Infinity,
    );
    await button("Go to latest reply").click();
    await tab(add);
    await key("Enter");
    const confirm = button("Confirm ₹" + total);
    async function review() {
      await idle();
      await expect(dialog).toHaveAccessibleName("Review order");
      await expect(dialog).toContainText(profile.city);
      await expect(dialog).toContainText(qty + " × " + dish.name);
      await expect(dialog).toContainText(dishId);
      await expect(confirm).toBeEnabled();
      await expect(button("Close")).toBeFocused();
      // The native modal must still prevent focus reaching the enabled composer.
      await input.evaluate((el) => el.focus());
      await expect(button("Close")).toBeFocused();
      await reflow();
      await assertEmptyHistory();
    }
    await review();
    const cart = await read("cart");
    expect(cart.revision).toBe(empty.revision + 1);
    expect(cart.items).toEqual([
      { dish_id: dishId, quantity: qty, name: dish.name, price: dish.price },
    ]);
    expect(cart.total).toBe(total);
    if (process.env.APPROVAL_EVIDENCE && id === 15)
      await page.screenshot({
        path: process.env.APPROVAL_EVIDENCE + "/review-" + width + ".png",
      });
    await key("Escape");
    await expect(input).toBeFocused();
    await send("yes");
    await expect(reply).toContainText(/fresh bill/i);
    await expect(dialog).toHaveCount(0);
    await assertEmptyHistory();
    expect(await read("cart")).toEqual(cart);
    expect(approvals).toHaveLength(0);
    await send("review");
    await review();
    // A second client invalidates the outstanding chat challenge without editing the cart.
    const invalidate = await page.request.post(origin + "/api/chat", {
      headers,
      data: { message: "yes" },
    });
    expect(invalidate.ok()).toBe(true);
    expect(await invalidate.text()).toMatch(/fresh bill/i);
    await tab(confirm);
    await key("Enter");
    await idle();
    await expect(dialog).toHaveCount(0);
    await expect(reply).toContainText(/fresh review/i);
    await expect(input).toBeFocused();
    await assertEmptyHistory();
    expect(await read("cart")).toEqual(cart);
    expect(approvals).toHaveLength(1);
    await send("review");
    await review();
    const gate = Promise.withResolvers();
    await page.route(
      "**/api/chat",
      async (r) => {
        await gate.promise;
        await r.continue();
      },
      { times: 1 },
    );
    try {
      await confirm.dblclick();
      await expect(dialog).toHaveAccessibleName("Submitting approval");
      await expect(confirm).toHaveCount(0);
      await assertEmptyHistory();
    } finally {
      gate.resolve();
    }
    await idle();
    await expect(dialog).toHaveAccessibleName("Orders");
    await expect(dialog.locator("summary", { hasText: "Receipt" })).toHaveCount(
      1,
    );
    await expect(dialog).toContainText("₹" + total);
    await expect(button("Close")).toBeFocused();
    await reflow();
    expect(approvals).toHaveLength(2);
    expect(new Set(approvals).size).toBe(2);
    expect(writes).not.toContain("/api/orders");
    const { orders } = await read("orders");
    expect(orders).toHaveLength(1);
    expect(orders[0].items).toEqual(cart.items);
    expect(orders[0].total).toBe(total);
    expect(await read("cart")).toMatchObject({
      revision: cart.revision + 1,
      total: 0,
      items: [],
    });
    await key("Escape");
    await expect(input).toBeFocused();
    console.log("PASS", width, id, dishId, qty, "×", dish.price, "one order");
  } finally {
    await page.request.post(origin + "/api/auth/logout", { headers, data: {} });
    await close();
  }
}
try {
  for (const width of [390, 1440])
    for (const id of [1, 2, 8, 15, 22, 29, 36]) await journey(id, width);
} finally {
  await browser.close();
}
