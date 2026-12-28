import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { launch, widths, setup, origin } from "./meal-browser.mjs";
import example from "../../docs/sprint-3/meal-example.json" with { type: "json" };
const browser = await launch();
const event = (key, value) =>
  "event: " + key + "\ndata: " + JSON.stringify(value) + "\n\n";
const fallback = event("text", { text: "Check this meal." });
const done = event("done", { mode: "limited" });
const options = event("meal_suggestions", example);
const other = structuredClone(example.meals[0]);
other.items[0].dish_id = "D0452";
other.items[0].name = "Other fixture";
const compare = event("meal_suggestions", {
  ...example,
  meals: [...example.meals, other],
});
const reply = (route, body) =>
  route.fulfill({ contentType: "text/event-stream", body });
try {
  for (const width of [390, ...widths.filter((w) => w !== 390)]) {
    const {
      page,
      input,
      button,
      dialog,
      activate,
      tab,
      reflow,
      writes,
      close,
      idle,
    } = await setup(browser, width);
    await page.goto(origin);
    await activate("Sign in");
    await tab(
      dialog.getByRole("button", { name: "Create account", exact: true }),
    );
    await page.keyboard.press("Enter");
    await page.getByLabel("Email").fill(randomUUID() + "@example.test");
    await page.getByLabel("Password").fill(randomUUID());
    await page.locator("[name=budget]").fill("600");
    await tab(
      dialog.getByRole("button", { name: "Create account", exact: true }),
    );
    await page.keyboard.press("Enter");
    await idle();
    let stream = compare + fallback + done;
    await page.route("**/api/chat", (route) => reply(route, stream));
    const send = async (value = "Plan a meal") => {
      await input.fill(value);
      await input.press("Enter");
      await expect(page.locator(".history > section").last()).toContainText(
        "Check this meal.",
      );
      await idle();
    };
    const add = button("Add meal 1");
    await activate("Plan a meal");
    await reflow();
    await activate(/English/);
    await expect(input).toHaveValue(/Royal Co 19/);
    await input.press("Enter");
    await add.waitFor();
    await activate("Compare meals");
    await expect(dialog.locator(".mealOption")).toHaveCount(2);
    await expect(dialog).toContainText("₹86 left");
    await reflow();
    await page.keyboard.press("Escape");
    await expect(button("Compare meals")).toBeFocused();
    await activate("Cheaper");
    await expect(input).toHaveValue("cheaper");
    await reflow();
    if (width === 390) {
      for (const bad of [
        options + options + fallback + done,
        options + fallback,
        options.replace('"total":514', '"total":513') + fallback + done,
        fallback + done,
      ]) {
        stream = bad;
        await send("New request");
        await expect(add).toHaveCount(0);
      }
      stream = options + fallback + done;
      await send();
      await add.waitFor();
      await page.route(
        "**/api/search-context",
        async (route) => {
          const response = await route.fetch();
          const body = await response.json();
          body.profile.budget = 599;
          await route.fulfill({ response, json: body });
        },
        { times: 1 },
      );
      await add.click();
      await expect(page.getByRole("alert")).toContainText("changed");
      await idle();
      await expect(button("Refresh")).toBeFocused();
      await activate("Refresh");
      await idle();
      expect(writes).not.toContain("/api/cart/meal");
      for (const code of [404, 409, 422, 503]) {
        await send();
        await add.waitFor();
        await input.fill("preserve");
        await page.route(
          "**/api/cart/meal",
          (route) => route.fulfill({ status: code, json: {} }),
          { times: 1 },
        );
        await add.click();
        await button("Refresh").waitFor();
        await idle();
        await expect(input).toHaveValue("preserve");
        await expect(add).toHaveCount(0);
        await activate("Refresh");
        await idle();
      }
      stream = options + fallback + done;
      await send();
      await add.waitFor();
    }
    const before = writes.length;
    let receipt;
    await page.route("**/api/cart/meal", async (route) => {
      const response = await route.fetch();
      receipt = await response.json();
      if (width === 320) return route.abort("failed");
      await route.fulfill({ response });
    });
    await tab(add);
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(dialog).toHaveAttribute("aria-label", "Cart");
    await idle();
    expect(receipt.items).toHaveLength(2);
    expect(receipt.total).toBe(514);
    expect(receipt.revision).toBe(1);
    await expect(dialog).toContainText("₹514");
    await reflow();
    expect(writes.slice(before)).toEqual(["/api/cart/meal"]);
    await page.keyboard.press("Escape");
    if (width === 320) {
      await activate("Refresh");
      await idle();
    }
    await activate("Orders");
    await expect(dialog).toContainText("No orders yet.");
    await page.keyboard.press("Escape");
    stream =
      event("meal_suggestions", { ...example, cart_revision: 1 }) +
      fallback +
      done;
    await send();
    await expect(add).toHaveCount(0);
    expect(writes.filter((x) => x === "/api/orders")).toHaveLength(0);
    if (width === 390) {
      await page.route(
        "**/api/search-context",
        (route) => route.fulfill({ status: 401, json: {} }),
        { times: 1 },
      );
      await button("Refresh").click();
      await expect(button("Explore demo")).toBeVisible();
    }
    await close();
    console.log(
      width,
      "meal fixture, comparison, real atomic cart and zero orders passed",
    );
  }
} finally {
  await browser.close();
}
