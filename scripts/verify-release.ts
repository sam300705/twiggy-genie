import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";

export async function verifyRelease(
  origin: string,
  sha: string,
  html: string,
  request = fetch,
) {
  if (origin !== "https://twiggy-genie-sam300705.vercel.app")
    throw Error("Configure TWIGGY_ORIGIN with a verified project origin");
  if (!/^[a-f0-9]{40}$/.test(sha)) throw Error("Missing release SHA");
  const assets = html.match(/\/assets\/[\w.-]+/g);
  if (!assets?.length) throw Error("Build the client before verification");
  const failures: string[] = [];
  await Promise.all(
    ["/", "/api/health", "/api/ready", "/mcp"].map(async (path) => {
      try {
        const r = await request(origin + path, {
          redirect: "manual",
          signal: AbortSignal.timeout(12000),
        });
        const fail = (reason: string) =>
          failures.push(path + " HTTP " + r.status + " " + reason);
        if (path === "/mcp") {
          if (r.status !== 405 || r.headers.get("allow") !== "POST")
            fail("expected 405 and Allow POST");
        } else if (r.status !== 200) fail("expected 200");
        else if (path === "/") {
          const body = await r.text();
          if (
            !body.includes("Twiggy Genie") ||
            !assets.every((asset) => body.includes(asset))
          )
            fail("homepage or entry assets differ");
        } else {
          if ((await r.json())?.ok !== true) fail("expected ok true");
          if (
            path === "/api/ready" &&
            r.headers.get("x-twiggy-release") !== sha
          )
            fail("missing or mismatched release SHA");
        }
      } catch {
        failures.push(path + " request failed or response invalid");
      }
    }),
  );
  return failures;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = readFileSync("web/dist/index.html", "utf8");
  for (const delay of [0, 30000, 60000]) {
    await wait(delay);
    const failures = await verifyRelease(
      process.env.TWIGGY_ORIGIN ?? "",
      process.env.GITHUB_SHA ?? "",
      html,
    );
    if (!failures.length) {
      console.log(
        "Release verified",
        process.env.TWIGGY_ORIGIN,
        process.env.GITHUB_SHA,
      );
      break;
    }
    console.log(
      (delay === 60000 ? "::error::" : "::notice::") + failures.join(" | "),
    );
    if (delay === 60000) process.exitCode = 1;
  }
}
