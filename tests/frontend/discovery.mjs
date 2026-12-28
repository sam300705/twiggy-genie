// Local disposable sessions only. All recommendations and cart edits use the real server.
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
const origin = "http://127.0.0.1:" + Number(process.env.PORT || 3000);
const evidence = process.env.DISCOVERY_EVIDENCE || "/tmp/twiggy-discovery";
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
try {
  // At 200% zoom a 1440×800 display exposes 720×400 CSS pixels.
  for (const width of [320, 390, 768, 1440, 720]) {
    const zoomed = width === 720;
    const page = await browser.newPage({
      viewport: { width, height: zoomed ? 400 : 800 },
      deviceScaleFactor: zoomed ? 2 : 1,
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10000);
    const errors = [],
      writes = [];

    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (r.method() !== "GET") writes.push(new URL(r.url()).pathname);
    });
    const btn = (name) =>
      page.getByRole("button", { name, exact: typeof name === "string" });
    const click = (name) => btn(name).click();
    const press = (key) => page.keyboard.press(key);
    const input = page.getByLabel("Message Genie");
    const dialog = page.getByRole("dialog");
    const active = btn(/Active filters/);
    const idle = () =>
      expect(page.locator("main")).toHaveAttribute("aria-busy", "false", {
        timeout: 15000,
      });
    const ready = async () => {
      await idle();
      await active.waitFor();
    };
    const demo = async () => {
      await click("Explore demo");
      await click("Save changes");
      await ready();
    };
    const send = async (text) => {
      await input.fill(text);
      await press("Enter");
    };
    const shot = async (name) => {
      expect(
        await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll("dialog[open],.scroll"),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
      ).toBe(true);
      await page.screenshot({
        path:
          evidence + "/" + name + "-" + (zoomed ? "zoom200" : width) + ".png",
      });
    };
    const tabTo = async (target, reverse = false) => {
      for (let n = 0; n < 80; n++) {
        if (await target.evaluate((el) => document.activeElement === el))
          return;
        await press(reverse ? "Shift+Tab" : "Tab");
      }
      await expect(target).toBeFocused();
    };
    await page.goto(origin);
    await demo();
    await expect(active).toContainText("No cap");
    await click("Profile");
    await page.locator("[name=budget]").fill("500");
    await page.locator("[value=peanut]").check();
    await click("Save changes");
    await ready();
    await send("सोया के बिना ३०० रुपये के अंदर चावल");
    await ready();
    await expect(active).toContainText("peanut, soy");
    await send("aur sasta dikhao");
    await ready();
    await expect(active).toContainText("peanut, soy");
    await active.click();
    await expect(dialog.locator("dd").nth(0)).toContainText("peanut · ₹500");
    await expect(dialog.locator("dd").nth(1)).toContainText("soy · ₹300");
    await shot("settings");
    await press("Escape");
    await expect(active).toBeFocused();
    const start = writes.length;
    const toggles = btn(/^Compare D/);
    const compare = btn(/^Compare \(/);
    await tabTo(toggles.first());
    for (let i = 0; i < 3; i++) {
      await tabTo(toggles.nth(i));
      await press("Space");
    }
    await expect(toggles.nth(3)).toBeDisabled();
    await tabTo(compare, true);
    await press("Enter");
    await expect(dialog.locator(".choice")).toHaveCount(3);
    await shot("comparison");
    if (zoomed) {
      expect(
        await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]),
      ).toEqual([720, 400, 2]);
      const rows = await dialog
        .locator(".choice")
        .evaluateAll((cards) =>
          cards.map((card) => card.getBoundingClientRect().top),
        );
      expect(rows[1]).toBeGreaterThan(rows[0]);
    }
    await press("Escape");
    await expect(compare).toBeFocused();
    await press("Enter");
    await tabTo(btn(/^Remove D/).first());
    await press("Enter");
    await expect(dialog.locator(".choice")).toHaveCount(2);
    await tabTo(btn("Clear selection"));
    await press("Enter");
    await expect(dialog).toContainText("0 of 3");
    await press("Escape");
    await toggles.first().click();
    await page.locator(".refine summary").click();
    for (const name of [/English/, /Hinglish/, /^Hindi/]) {
      await click(name);
      await expect(input).toBeFocused();
      expect(await input.inputValue()).toBeTruthy();
    }
    expect(writes.length).toBe(start);
    await active.click();
    await click("Reset temporary filters");
    await ready();
    await expect(toggles).toHaveCount(0);
    await expect(active).not.toContainText("soy");
    await expect(active).toContainText("peanut");
    await send("two rice at Royal Co 19");
    await ready();
    await expect(btn("Add 2 D0459")).toBeVisible();
    await expect(page.locator(".choice").first()).toContainText(
      "2 × ₹228 = ₹456",
    );
    await btn("Add 2 D0459").scrollIntoViewIfNeeded();
    await shot("quantity");
    await send("rice under 300 at Royal Co 19");
    await ready();
    // A tighter budget is not permission to reduce two servings to one.
    await expect(page.locator(".message").last()).toContainText("2 servings");
    await expect(btn("Add D0452")).toHaveCount(0);
    await send("एक चावल at Royal Co 19");
    await ready();
    await expect(btn("Add D0452")).toBeVisible();
    const read = page.waitForRequest("**/api/search-context");
    await click("Add D0452");
    await ready();
    await expect(dialog).toContainText("₹286");
    await press("Escape");
    // Simulate another client setting an explicit owner-wide checkout cap.
    const request = await read;
    const revision = (await (await request.response()).json()).cart_revision;
    const preview = await page.request.post(origin + "/api/orders/preview", {
      headers: {
        Authorization: await request.headerValue("authorization"),
        Origin: origin,
      },
      data: { budget: 295, expected_revision: revision },
    });
    expect(preview.ok()).toBe(true);
    await active.click();
    await click("Reset temporary filters");
    await ready();
    await expect(active).toContainText("₹9 left");
    // A draft must not convert the remaining balance into a new whole-cart limit.
    const refine = page.locator(".refine");
    if (!(await refine.evaluate((el) => el.open)))
      await refine.locator("summary").click();
    await click(/English/);
    await expect(input).not.toHaveValue(/₹9/);
    await press("Enter");
    await ready();
    await expect(active).toContainText("₹9 left");
    await active.click();
    await expect(dialog.locator("dd").nth(1)).toHaveText("None");
    await expect(dialog.locator("dd").nth(2)).toHaveText("₹295");
    await expect(dialog).toContainText("₹286 in cart");
    await press("Escape");
    await expect(btn(/Confirm ₹/)).toHaveCount(0);
    // Delay an older read while a second message changes limits at the same revision.
    const delayed = Promise.withResolvers(),
      release = Promise.withResolvers(),
      finished = Promise.withResolvers();
    await page.route(
      "**/api/search-context",
      async (route) => {
        const response = await route.fetch();
        delayed.resolve();
        await release.promise;
        await route.fulfill({ response });
        finished.resolve();
      },
      { times: 1 },
    );
    await send("rice");
    await delayed.promise;
    await send("rice without dairy");
    await ready();
    await expect(active).toContainText("dairy");
    release.resolve();
    await finished.promise;
    await expect(active).toContainText("dairy");
    await page.route(
      "**/api/search-context",
      (r) => r.fulfill({ status: 503, json: {} }),
      { times: 1 },
    );
    await send("rice");
    await input.fill("keep my draft");
    await expect(btn("Retry settings")).toBeVisible();
    await expect(input).toBeFocused();
    await expect(toggles).toHaveCount(0);
    const beforeRetry = writes.length;
    await click("Retry settings");
    await ready();
    await expect(input).toHaveValue("keep my draft");
    expect(writes.length).toBe(beforeRetry);
    // Interrupt the stream after the server persists a restriction. No retry of chat.
    await page.route(
      "**/api/chat",
      async (route) => {
        const response = await route.fetch();
        const body = await response.text();
        expect(body).toContain("event: done");
        await route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: body.split("event: done")[0],
        });
      },
      { times: 1 },
    );
    const prior = writes.length;
    await send("rice without soy");
    await ready();
    await expect(page.getByRole("alert")).toContainText("interrupted");
    await expect(active).toContainText("soy");
    await expect(toggles).toHaveCount(0);
    expect(writes.slice(prior)).toEqual(["/api/chat"]);
    // An old session's expired read must never sign out a new identity.
    const pending = Promise.withResolvers(),
      unblock = Promise.withResolvers(),
      done = Promise.withResolvers();
    await page.route(
      "**/api/search-context",
      async (route) => {
        pending.resolve();
        await unblock.promise;
        await route.fulfill({ status: 401, json: {} });
        done.resolve();
      },
      { times: 1 },
    );
    await send("rice");
    await pending.promise;
    await click("Profile");
    await click("Sign out");
    await demo();
    unblock.resolve();
    await done.promise;
    await click("Browse");
    await ready();
    const field = page.getByLabel("Search restaurants and dishes");
    await field.fill("zzzzzzz");
    await click("Search");
    await ready();
    await click("Browse all with my filters");
    await ready();
    await page
      .locator(".venue")
      .filter({ hasText: "Royal Co 19" })
      .getByRole("button")
      .click();
    await ready();
    await toggles.first().click();
    await toggles.nth(1).click();
    await compare.click();
    await expect(dialog.locator(".choice")).toHaveCount(2);
    await press("Escape");
    await click("Ask Genie");
    await expect(active).not.toContainText(/peanut|soy|dairy/);
    await expect(active).toContainText("No cap");
    await expect(input).toHaveValue("");
    await expect(page.locator(".message")).toHaveCount(0);
    await page.route(
      "**/api/search-context",
      (r) => r.fulfill({ status: 401, json: {} }),
      { times: 1 },
    );
    await send("rice");
    await expect(page.getByRole("alert")).toContainText("Session expired");
    await expect(active).toHaveCount(0);
    expect(writes).not.toContain("/api/orders");
    expect(errors).toEqual([]);
    console.log(
      width,
      "PASS discovery, keyboard, comparison, limits, reset, late response, 503, isolation, 401",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
