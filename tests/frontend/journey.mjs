// Run against a disposable local server only. Creates a demo session and order.
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await browser.newPage({ reducedMotion: "reduce" });
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("422")) errors.push(m.text());
});
const button = (name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const click = (name) => button(name).click();
const ready = () =>
  expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
    timeout: 15000,
  });
const dialog = page.getByRole("dialog");
const capture = async (label) => {
  await page.screenshot({
    path: "test-results/" + label + ".png",
    fullPage: true,
  });
};
async function sweep(label) {
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width > 768 ? 900 : 800 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      label + " " + width,
    ).toBe(true);
    if ([390, 1440].includes(width)) await capture(label + width);
  }
}
try {
  await mkdir("test-results", { recursive: true });
  await page.goto("http://127.0.0.1:" + Number(process.env.PORT || 3000));
  await sweep("welcome");
  await click("Connect MCP");
  await expect(dialog.locator("code")).toHaveText(
    new URL(page.url()).origin + "/mcp",
  );
  await page.keyboard.press("Escape");
  await expect(button("Connect MCP")).toBeFocused();
  await click("Explore demo");
  await expect(page.getByLabel("Latitude")).toHaveValue("12.95113");
  await click("Save changes");
  await ready();
  await sweep("home");
  await click("Profile");
  await page.locator("[name=budget]").fill("500");
  await page.locator("[value=peanut]").check();
  await click("Save changes");
  await ready();
  await click("Bengaluru");
  for (const [key, value] of Object.entries({
    label: "Demo",
    lat: "12.95113",
    lng: "77.65974",
  }))
    await page.locator("[name=" + key + "]").fill(value);
  await click("Save changes");
  await ready();
  await page
    .getByLabel("Message Genie")
    .fill("Show spicy Schezwan fried rice from Royal Co 19");
  await click("Send");
  await ready();
  await expect(page.locator(".message").last()).toContainText("D0452");
  await expect(page.getByText(/Limited mode/)).toBeVisible();
  await capture("conversation");
  await click("Browse");
  await ready();
  await capture("restaurants");
  await page
    .locator(".card")
    .filter({ hasText: "Royal Co 19" })
    .getByRole("button")
    .click();
  await ready();
  await click("Add D0452");
  await ready();
  await expect(page.locator("aside")).toContainText("₹286");
  await click("Increase D0452");
  await ready();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("aside")).toContainText("₹286");
  await capture("rejection");
  await page
    .locator(".card")
    .filter({ hasText: "D0459" })
    .getByRole("button", { name: /Swap/ })
    .click();
  await ready();
  await click("Increase D0459");
  await ready();
  await expect(page.locator("aside")).toContainText("₹44 left");
  await sweep("menu");
  await page.setViewportSize({ width: 390, height: 800 });
  await click(/Your cart/);
  await capture("cart");
  await click(/Review order/);
  await ready();
  await expect(dialog).toContainText("₹456");
  await capture("checkout");
  await click(/Confirm ₹456/);
  await ready();
  await expect(dialog).toContainText("PLACED");
  await capture("tracking");
  page.once("dialog", (d) => d.accept());
  await click("Cancel order");
  await ready();
  await expect(dialog).toContainText("CANCELLED");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log(
    "PASS: responsive views, profile, address, streamed search, menu, rejected edit, swap, review, placement and cancellation",
  );
} catch (e) {
  console.error((await page.locator("body").innerText()).slice(-900), errors);
  throw e;
} finally {
  await browser.close();
}
