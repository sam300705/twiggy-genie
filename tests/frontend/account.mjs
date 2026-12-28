// Disposable loopback database only. Exercises the high-value REST flow.
import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 860 } });
    const email = randomUUID() + "@example.test",
      password = randomUUID();
    const click = (name) =>
      page
        .getByRole("button", { name, exact: typeof name === "string" })
        .click();
    const ready = () =>
      expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
        timeout: 10000,
      });
    const dialog = page.getByRole("dialog");
    const failures = [];
    page.on("pageerror", (e) => failures.push(e.message));
    page.setDefaultTimeout(8000);
    async function auth(action) {
      if (width === 390 && action === "Create account") {
        await click("Sign in");
        await page
          .getByRole("dialog")
          .getByRole("button", { name: action })
          .click();
      } else await click(action);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Password").fill(password);
      await dialog.getByRole("button", { name: action }).click();
      await ready();
    }
    try {
      await page.goto("http://127.0.0.1:" + Number(process.env.PORT || 3000));
      await auth("Create account");
      await click("Browse");
      await ready();
      await page
        .locator(".venue")
        .filter({ hasText: "Royal Co 19" })
        .getByRole("button")
        .click();
      await ready();
      await click("Add D0452");
      await ready();
      if (width === 390) await click(/Your cart/);
      for (let i = 1; i < 8; i++) {
        await click("Increase D0452");
        await ready();
      }
      await click(/Review order/);
      await ready();
      const submissions = [];
      page.on("request", (request) => {
        if (
          request.method() === "POST" &&
          new URL(request.url()).pathname === "/api/orders"
        )
          submissions.push(request);
      });
      await click(/Approve step 1 ₹2288/);
      await ready();
      await expect(dialog).toContainText("Approval 2 of 2");
      expect(submissions).toHaveLength(1);
      const first = submissions[0];
      const authorization = await first.headerValue("authorization");
      const history = await page.request.get(first.url(), {
        headers: authorization ? { authorization } : {},
      });
      expect(history.ok()).toBe(true);
      expect((await history.json()).orders).toEqual([]);
      await click(/Final confirmation ₹2288/);
      await ready();
      await expect(dialog).toContainText("PLACED");
      expect(submissions).toHaveLength(2);
      expect(submissions[1].postDataJSON().confirmation_id).not.toBe(
        first.postDataJSON().confirmation_id,
      );
      await page.keyboard.press("Escape");
      await click("Profile");
      await click("Sign out");
      await auth("Sign in");
      await page.reload();
      await auth("Sign in");
      await click("Orders");
      await ready();
      await expect(dialog.getByText("Receipt", { exact: true })).toHaveCount(1);
      await expect(dialog).toContainText("₹2288");
      expect(failures).toEqual([]);
      console.log(
        width,
        "PASS: signup, two-stage approval, sign out, login and restored single order after reload and reauthentication",
      );
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
