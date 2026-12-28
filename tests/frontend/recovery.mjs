// Disposable local server only. All faults are injected into this browser context.
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const origin = "http://127.0.0.1:" + Number(process.env.PORT || 3000);
let failures = 0;
async function check(name, width, test) {
  const page = await browser.newPage({
    viewport: { width, height: 860 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.name));
  const button = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const click = (name) => button(name).click();
  const ready = () =>
    expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
      timeout: 15000,
    });
  const send = async (message) => {
    await page.getByLabel("Message Genie").fill(message);
    await click("Send");
    await ready();
  };
  const alert = page.getByRole("alert");
  const dialog = page.getByRole("dialog");
  try {
    await page.goto(origin);
    await button("Connect MCP").waitFor({ state: "visible" });
    await page.keyboard.press("Tab");
    await expect(button("Connect MCP")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog.locator("code")).toHaveText(origin + "/mcp");
    await page.keyboard.press("Escape");
    await expect(button("Connect MCP")).toBeFocused();
    await click("Explore demo");
    await click("Save changes");
    await ready();
    await test({ page, button, click, ready, send, alert, dialog });
    expect(errors).toEqual([]);
    console.log("PASS", width, name);
  } catch (e) {
    failures++;
    console.error("FAIL", width, name, e.stack.slice(0, 1100));
  } finally {
    await page.close();
  }
}
const rice =
  "Show spicy Schezwan fried rice from Royal Co 19 within 25 minutes";
const unavailable = (route) =>
  route.fulfill({
    status: 503,
    contentType: "text/html",
    body: "<h1>Unavailable</h1>",
  });
try {
  for (const width of [390, 1440]) {
    await check(
      "budget, allergy and keyboard",
      width,
      async ({ page, click, ready, send, button }) => {
        for (const soy of [false, true]) {
          await click("Profile");
          await page.locator("[name=budget]").fill("500");
          await page.locator("[value=peanut]").check();
          if (soy) await page.locator("[value=soy]").check();
          await click("Save changes");
          await ready();
          await send(rice);
          const response = page.locator(".message").last();
          if (!soy) {
            for (const id of ["D0452", "D0455", "D0459"])
              await expect(response).toContainText(id);
            await expect(response).not.toContainText("D0453");
            await expect(response).toContainText("soy");
            await expect(button("Add D0452")).toBeEnabled();
          } else {
            await expect(response).not.toContainText(/D0452|D0455|D0459/);
            await expect(response).toContainText(
              /no verified match|no match|conflict/i,
            );
            await expect(button("Add D0452")).toHaveCount(0);
          }
        }
      },
    );
    await check(
      "keyboard clarification and draft preservation",
      width,
      async ({ page, send, button, click }) => {
        const request = "Show me something to eat";
        const reply = "Which ingredients or diets should I exclude?";
        let chats = 0;
        await page.route("**/api/chat", (route) => {
          chats++;
          return route.fulfill({
            contentType: "text/event-stream",
            body:
              "event: text\ndata: " +
              JSON.stringify({ text: reply }) +
              '\n\nevent: done\ndata: {"mode":"limited"}\n\n',
          });
        });
        await send(request);
        const composer = page.getByLabel("Message Genie");
        await composer.focus();
        await page.keyboard.press("Shift+Tab");
        await expect(button("Go to latest reply")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(
          page.getByRole("heading", { name: /Genie/ }).last(),
        ).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(button("Edit request")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(composer).toBeFocused();
        await expect(composer).toHaveValue(request);
        await composer.fill("No dairy");
        await click("Continue your draft");
        await expect(composer).toHaveValue("No dairy");
        await click("Check profile");
        await expect(
          page.getByRole("dialog", { name: "Profile" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(button("Check profile")).toBeFocused();
        expect(chats).toBe(1);
      },
    );
    await check(
      "order clarification returns focus after refresh",
      width,
      async ({ page, send, button, click, ready }) => {
        await send("yes");
        await click("Check orders");
        await expect(
          page.getByRole("dialog", { name: "Orders" }),
        ).toBeVisible();
        await ready();
        await page.keyboard.press("Escape");
        await expect(button("Check orders")).toBeFocused();
      },
    );
    await check(
      "503 discovery retry",
      width,
      async ({ page, click, ready, alert }) => {
        await page.route("**/api/restaurants*", unavailable, { times: 1 });
        await click("Browse");
        await ready();
        await expect(alert).toContainText("Service unavailable");
        await click("Refresh");
        await ready();
        await expect(page.locator(".venue").first()).toBeVisible();
      },
    );
    await check(
      "503 history and chat",
      width,
      async ({ page, click, ready, send, alert, dialog }) => {
        await page.route("**/api/chat", unavailable, { times: 1 });
        await send(rice);
        await expect(alert).toContainText("Service unavailable");
        await expect(page.getByLabel("Message Genie")).toHaveValue(rice);
        await page.route("**/api/orders", unavailable, { times: 1 });
        await click("Orders");
        await ready();
        await expect(alert).toContainText("Service unavailable");
        await expect(dialog).not.toContainText("No orders yet");
        await click("Refresh");
        await ready();
        await expect(dialog).toContainText("No orders yet");
      },
    );
    await check(
      "truncated stream after real placement",
      width,
      async ({ page, button, click, ready, send, alert, dialog }) => {
        await send(rice);
        await click("Add D0452");
        await ready();
        let approvals = 0,
          dropped = false;
        await page.route("**/api/chat", async (route) => {
          approvals++;
          const response = await route.fetch();
          const stream = await response.text();
          const index = stream.indexOf("event: order_updated");
          dropped = index >= 0;
          await route.fulfill({
            status: 200,
            contentType: "text/event-stream",
            body: stream.slice(0, Math.max(index, 0)),
          });
        });
        await click(/Confirm ₹286/);
        await ready();
        expect(dropped).toBe(true);
        await expect(alert).toContainText("interrupted");
        await expect(dialog).toHaveCount(0);
        await expect(page.locator(".interrupted")).toContainText(
          "Reply incomplete",
        );
        await expect(button("Edit request")).toHaveCount(0);
        if (width === 390)
          await expect(
            page.getByRole("button", { name: /Your cart/ }),
          ).toContainText("₹0");
        else await expect(page.locator("aside")).toContainText("Your cart (0)");
        // Make the next history read unavailable. The reconciled receipt must already exist.
        await page.route("**/api/orders", unavailable, { times: 1 });
        await click("Orders");
        await ready();
        await expect(dialog.getByText("Receipt", { exact: true })).toHaveCount(
          1,
        );
        await expect(dialog).toContainText("₹286");
        expect(approvals).toBe(1);
      },
    );
    await check(
      "stale review rejected",
      width,
      async ({ page, click, ready, send, alert, dialog }) => {
        await send(rice);
        await click("Add D0452");
        await ready();
        await page.keyboard.press("Escape");
        if (width === 390) await click(/Your cart/);
        await click(/Review order/);
        await ready();
        let changed = false;
        await page.route(
          "**/api/orders",
          async (route) => {
            // Use the same local session to commit an intervening edit.
            const edit = await route.fetch({
              url: origin + "/api/cart/items/D0452",
              method: "PATCH",
              postData: { operation: "set", quantity: 2 },
            });
            changed = edit.ok();
            await route.continue();
          },
          { times: 1 },
        );
        const rejected = page.waitForResponse(
          (r) =>
            r.url() === origin + "/api/orders" &&
            r.request().method() === "POST",
        );
        await click(/Confirm ₹286/);
        expect((await rejected).status()).toBe(409);
        expect(changed).toBe(true);
        await ready();
        await expect(alert).toContainText("Review again");
        await expect(dialog).toHaveCount(0);
        if (width === 390) await click(/Your cart/);
        await expect(
          width === 390 ? dialog : page.locator("aside"),
        ).toContainText("₹572");
        if (width === 390) await page.keyboard.press("Escape");
        await click("Orders");
        await ready();
        await expect(dialog).toContainText("No orders yet");
      },
    );
  }
} finally {
  await browser.close();
}
if (failures) process.exitCode = 1;
