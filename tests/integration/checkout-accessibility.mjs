// Disposable local server only. Keep synthetic totals and approvals in Chromium.
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";

const origin = "http://127.0.0.1:" + Number(process.env.PORT || 3000);
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
try {
  for (const width of [320, 390, 768, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 720 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const button = (name) =>
      page.getByRole("button", { name, exact: typeof name === "string" });
    const dialog = page.getByRole("dialog");
    const press = (key) => page.keyboard.press(key);
    async function tabTo(target) {
      for (let i = 0; i < 40; i++) {
        if (await target.evaluate((el) => document.activeElement === el))
          return;
        await press("Tab");
      }
      await expect(target).toBeFocused();
    }
    const ready = () =>
      expect(page.locator("main")).toHaveAttribute("aria-busy", "false");
    await page.goto(origin);
    await button("Explore demo").click();
    await button("Save changes").click();
    await ready();
    for (const text of ["rice at Royal Co 19", "add D0452"]) {
      await page.getByLabel("Message Genie").fill(text);
      await button("Send").click();
      await ready();
    }
    await button(/Confirm ₹286/).waitFor();
    await press("Escape");
    const cart = button(/Your cart/);
    const review = button(/Review order/);
    async function openReview() {
      if (width <= 950) {
        await tabTo(cart);
        await press("Enter");
      }
      await tabTo(review);
      await press("Enter");
      await expect(dialog).toHaveAccessibleName("Review order");
      await ready();
    }
    let previews = 0,
      current;
    const approvals = [];
    const gate = Promise.withResolvers();
    await page.route("**/api/orders/preview", async (route) => {
      const response = await route.fetch();
      const bill = await response.json();
      previews++;
      const total = previews <= 3 ? 2000 : 2001;
      current = {
        ...bill,
        total,
        items: bill.items.map((item) => ({ ...item, price: total })),
        step: 1,
        steps: total > 2000 ? 2 : 1,
        confirmation_id: "review-" + previews,
        expires_at: new Date(Date.now() + 60000).toISOString(),
      };
      await route.fulfill({ json: current });
    });
    await page.route("**/api/orders", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      approvals.push(route.request().postDataJSON().confirmation_id);
      if (approvals.length === 1) {
        await gate.promise;
        return route.fulfill({
          status: 409,
          json: { error: { message: "Bill changed. Review again." } },
        });
      }
      if (approvals.length === 2)
        return route.fulfill({
          json: { ...current, step: 2, confirmation_id: "final" },
        });
      return route.fulfill({
        status: 503,
        json: { error: { message: "Service unavailable." } },
      });
    });
    await openReview();
    await press("Escape");
    await expect(width <= 950 ? cart : review).toBeFocused();
    await openReview();
    const confirm = button("Confirm ₹2000");
    await tabTo(confirm);
    const timer = page.getByRole("timer");
    const announcements = [];
    await page.exposeFunction("recordStatus", (text) =>
      announcements.push(text),
    );
    await dialog.getByRole("status").evaluate((status) => {
      new MutationObserver(() =>
        window.recordStatus(status.textContent),
      ).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    const initial = await timer.textContent();
    await expect(timer).not.toHaveText(initial);
    await expect(confirm).toBeFocused();
    await expect(timer).toHaveAttribute("aria-live", "off");
    await page.clock.setFixedTime(new Date(Date.now() + 65000));
    await expect(dialog.getByRole("status")).toContainText("expired");
    await expect(confirm).toHaveCount(0);
    // Let another tick pass to catch repeated live-region updates.
    await page.waitForTimeout(1100);
    await expect
      .poll(() => announcements)
      .toEqual([expect.stringContaining("expired")]);
    await page.clock.setFixedTime(new Date());
    await tabTo(button("Refresh review"));
    await press("Enter");
    await confirm.waitFor();
    expect(previews).toBe(3);
    expect(approvals).toEqual([]);
    await confirm.dblclick();
    await expect.poll(() => approvals.length).toBe(1);
    await expect(dialog).toHaveAccessibleName("Submitting approval");
    gate.resolve();
    await expect(page.getByRole("alert")).toContainText("Review again");
    await ready();
    expect(approvals).toEqual(["review-3"]);
    await openReview();
    const first = button("Approve step 1 ₹2001");
    await tabTo(first);
    await expect(dialog).toContainText("Step 2 places the order");
    await press("Enter");
    const final = button("Final confirmation ₹2001");
    await final.waitFor();
    await expect(dialog).toContainText("Approval 2 of 2");
    expect(approvals).toEqual(["review-3", "review-4"]);
    await expect(page.getByText(/PLACED ·/)).toHaveCount(0);
    expect(
      await dialog.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await tabTo(final);
    await press("Enter");
    await expect(page.getByRole("alert")).toContainText("Check Orders");
    await ready();
    expect(approvals).toEqual(["review-3", "review-4", "final"]);
    expect(errors).toEqual([]);
    console.log(width, "passed", approvals);
    await page.close();
  }
} finally {
  await browser.close();
}
