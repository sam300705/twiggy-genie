// One synthetic demo search. No account credentials, cart edits or approvals.
import { chromium, expect } from "@playwright/test";
const origin = "https://twiggy-genie-sam300705.vercel.app";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(30000);
  await page.route("**/*", route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin || (req.method() !== "GET" &&
        !(req.method() === "POST" && ["/api/eval/token", "/api/addresses", "/api/chat"].includes(url.pathname))))
      return route.abort();
    return route.continue();
  });
  const ready = await page.request.get(origin + "/api/ready", { maxRedirects: 0 });
  expect(ready.status()).toBe(200);
  console.log("Release", ready.headers()["x-twiggy-release"]);
  await page.goto(origin);
  const click = name => page.getByRole("button", { name, exact:true }).click();
  await click("Explore demo");
  await click("Use city centre");
  await expect(page.getByRole("dialog")).toBeHidden({timeout:20000});
  await expect(page.locator("main")).toHaveAttribute("aria-busy","false",{timeout:20000});
  await page.getByLabel("Message Genie").fill("Find Indian cottage cheese");
  const reply = page.waitForResponse(origin + "/api/chat");
  await click("Send");
  const response = await reply;
  expect(response.status()).toBe(200);
  const stream = await response.text();
  const label = page.getByRole("heading", {name:/Genie · (Gemini|Limited mode)/});
  await label.waitFor();
  console.log("Browser result", await label.innerText());
  expect(stream.includes("event: error")).toBe(false);
  expect(stream.includes('"mode":"gemini"')).toBe(true);
  await expect(label).toContainText("Gemini");
} finally {
  await browser.close();
}
