// Disposable loopback database only. Exercises the high-value REST flow.
import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const email = randomUUID() + "@example.test",
  password = randomUUID();
const click = (name) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).click();
const ready = () =>
  expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
    timeout: 10000,
  });
const dialog = page.getByRole("dialog");
const failures = [];
page.on("pageerror", (e) => failures.push(e.message));
page.setDefaultTimeout(8000);
async function auth(action) {
  await click(action);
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
  for (let i = 1; i < 8; i++) {
    await click("Increase D0452");
    await ready();
  }
  await click(/Review order/);
  await ready();
  await click(/Approve step 1 ₹2288/);
  await ready();
  await expect(dialog).toContainText("Approval 2 of 2");
  await click(/Final confirmation ₹2288/);
  await ready();
  await expect(dialog).toContainText("PLACED");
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
    "PASS: signup, two-stage approval, sign out, login and restored single order after reload and reauthentication",
  );
} finally {
  await browser.close();
}
