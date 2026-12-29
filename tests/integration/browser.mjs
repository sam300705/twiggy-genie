import { chromium, expect } from "@playwright/test";
import "dotenv/config";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  for (const width of [1440, 390, 320, 768]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(process.env.APP_ORIGIN);
    await page.getByText("Explore demo").waitFor();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 1440)
      await page.screenshot({ path: "docs/screens/home.png" });
    await page.getByText("Explore demo").click();
    await page.getByLabel("Address label").fill("Simulated demo");
    await page.getByLabel("Latitude").fill("12.95113");
    await page.getByLabel("Longitude").fill("77.65974");
    await page.getByText("Save changes").click();
    // The address dialog keeps the composer inert until the save finishes.
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    const input = page.getByLabel("Message Genie");
    const send = async (text) => {
      await input.fill(text);
      await page.getByRole("button", { name: "Send", exact: true }).click();
    };
    await send("rice at Royal Co 19");
    await page.getByText(/D0452/).first().waitFor();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width === 390)
      await page.screenshot({ path: "docs/screens/mobile.png" });
    await send("add D0452");
    const confirm = page.getByRole("button", { name: /Confirm ₹286/ });
    await confirm.waitFor();
    await confirm.click();
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByText(/CANCELLED · ₹286/).waitFor();
    expect(errors).toEqual([]);
    await page.close();
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
