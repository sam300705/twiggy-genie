// Run only against a disposable local database.
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
export const origin = "http://127.0.0.1:" + Number(process.env.PORT || 3000);
export const launch = () =>
  chromium.launch({
    executablePath:
      process.env.CHROMIUM ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
export const widths = [320, 390, 768, 1440, 720];
export async function setup(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 720 ? 400 : 800 },
    deviceScaleFactor: width === 720 ? 2 : 1,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8000);
  const errors = [],
    writes = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("request", (req) => {
    if (req.method() !== "GET") writes.push(new URL(req.url()).pathname);
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  const dialog = page.getByRole("dialog");
  const input = page.getByLabel("Message Genie");
  const idle = () =>
    expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
      timeout: 15000,
    });
  const tab = async (target) => {
    for (let i = 0; i < 65; i++) {
      if (await target.evaluate((el) => document.activeElement === el)) return;
      await page.keyboard.press("Tab");
    }
    await expect(target).toBeFocused();
  };
  const activate = async (name) => {
    await tab(button(name));
    await page.keyboard.press("Enter");
  };
  const reflow = async () =>
    expect(
      await page.evaluate(() =>
        [
          document.documentElement,
          ...document.querySelectorAll("dialog[open],.scroll,.mealOption"),
        ].every((e) => e.scrollWidth <= e.clientWidth + 1),
      ),
    ).toBe(true);
  const boot = async () => {
    await page.goto(origin);
    await activate("Explore demo");
    await activate("Use city centre");
    await idle();
  };
  const close = async () => {
    expect(errors).toEqual([]);
    await page.close();
  };
  return {
    page,
    button,
    dialog,
    input,
    idle,
    tab,
    activate,
    reflow,
    boot,
    close,
    writes,
  };
}
