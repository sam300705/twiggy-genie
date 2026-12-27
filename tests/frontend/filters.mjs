// Requires the Captain's C3 session limits, migration 2 and a disposable local DB.
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const origin = "http://127.0.0.1:" + Number(process.env.PORT || 3000);
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 860 } });
    page.setDefaultTimeout(10000);
    const button = (name) => page.getByRole("button", { name, exact: true });
    const click = (name) => button(name).click();
    const ready = () =>
      expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
        timeout: 15000,
      });
    const send = async (text) => {
      await page.getByLabel("Message Genie").fill(text);
      await click("Send");
      await ready();
    };
    await page.goto(origin);
    await click("Explore demo");
    await click("Save changes");
    await ready();
    await click("Profile");
    await page.locator("[name=budget]").fill("500");
    await page.locator("[value=peanut]").check();
    await click("Save changes");
    await ready();
    await click("Browse");
    await ready();
    await page
      .locator(".venue")
      .filter({ hasText: "Royal Co 19" })
      .getByRole("button")
      .click();
    await ready();
    await expect(button("Add D0452")).toBeEnabled();
    await click("Ask Genie");
    await send("rice under ₹250 without soy");
    await send("show cheaper rice");
    const message = page.locator(".message").last();
    await expect(message).toContainText("₹250");
    await expect(message).toContainText("soy");
    const options = message.locator(".choice");
    expect(await options.count()).toBeGreaterThan(0);
    const prices = [];
    for (const option of await options.all()) {
      await expect(option.locator("p")).not.toContainText(/soy|peanut/);
      const price = Number(
        (await option.locator("strong").innerText()).slice(1),
      );
      expect(price).toBeLessThanOrEqual(250);
      prices.push(price);
    }
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    await click("Browse");
    await ready();
    const stale = button("Add D0452");
    const canAdd = (await stale.isVisible()) && (await stale.isEnabled());
    if (canAdd) {
      const rejection = page.waitForResponse((r) =>
        r.url().endsWith("/cart/items/D0452"),
      );
      await stale.click();
      expect((await rejection).status()).toBe(422);
      await ready();
      await expect(page.getByRole("alert")).toBeVisible();
    }
    if (width === 390)
      await expect(
        page.getByRole("button", { name: /Your cart/ }),
      ).toContainText("₹0");
    else await expect(page.locator("aside")).toContainText("Your cart (0)");
    await click("Ask Genie");
    await send("reset search");
    await expect(message).toContainText("Temporary filters cleared");
    await click("Profile");
    await expect(page.locator("[name=budget]")).toHaveValue("500");
    await expect(page.locator("[value=peanut]")).toBeChecked();
    await expect(page.locator("[value=soy]")).not.toBeChecked();
    await page.keyboard.press("Escape");
    await send("rice at Royal Co 19");
    await expect(button("Add D0452")).toBeEnabled();
    console.log(
      width,
      "filters, price ordering, cart and reset passed. Stale card enabled:",
      canAdd,
    );
    if (canAdd) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
