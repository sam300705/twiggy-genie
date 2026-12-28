import { expect, it, vi } from "vitest";
import { verifyRelease } from "../../scripts/verify-release.js";

const origin = "https://twiggy-genie-sam300705.vercel.app";
const sha = "a".repeat(40);
const html = "Twiggy Genie /assets/main.js /assets/main.css";

it("refuses missing, unrelated or malformed targets before making requests", async () => {
  const request = vi.fn();
  for (const url of [
    "",
    "https://twiggy-genie.vercel.app",
    origin + "/other",
    "http://localhost",
  ]) {
    await expect(verifyRelease(url, sha, html, request)).rejects.toThrow(
      "TWIGGY_ORIGIN",
    );
  }
  expect(request).not.toHaveBeenCalled();
});

const readAsset = (path: string) => Buffer.from("built " + path);
const request: typeof fetch = async (url, options) => {
  expect(options?.redirect).toBe("manual");
  const path = String(url).slice(origin.length);
  if (path.startsWith("/assets/"))
    return new Response(readAsset(path), {
      headers: {
        "Content-Type": path.endsWith(".css")
          ? "text/css"
          : "text/javascript; charset=utf-8",
      },
    });
  switch (String(url).slice(origin.length)) {
    case "/":
      return new Response(html);
    case "/mcp":
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    default:
      return Response.json(
        { ok: true },
        { headers: { "X-Twiggy-Release": sha } },
      );
  }
};
it("requires matching client, release, readiness and MCP method", async () => {
  expect(await verifyRelease(origin, sha, html, request, readAsset)).toEqual(
    [],
  );
  expect(
    await verifyRelease(
      origin,
      "b".repeat(40),
      html.replace("main.css", "old.css"),
      request,
      readAsset,
    ),
  ).toHaveLength(2);
  expect(
    await verifyRelease(
      origin,
      sha,
      html,
      async () => new Response(null, { status: 302 }),
      readAsset,
    ),
  ).toHaveLength(6);
});

it.each([
  [404, "text/javascript", "missing"],
  [200, "text/html", html],
  [200, "text/javascript", "stale build"],
  [200, "application/javascript", ""],
] as const)(
  "rejects a broken JS entry even with a healthy homepage (%s %s)",
  async (status, type, body) => {
    const failures = await verifyRelease(
      origin,
      sha,
      html,
      (url, init) =>
        String(url).endsWith("/main.js")
          ? Promise.resolve(
              new Response(body, { status, headers: { "Content-Type": type } }),
            )
          : request(url, init),
      readAsset,
    );
    expect(failures).toEqual([
      expect.stringContaining("/assets/main.js HTTP " + status),
    ]);
  },
);

it("requires both JS and CSS before probing production", async () => {
  const fetcher = vi.fn();
  for (const entry of ["/assets/main.js", "/assets/main.css", ""]) {
    await expect(verifyRelease(origin, sha, entry, fetcher)).rejects.toThrow(
      "Build the client",
    );
  }
  expect(fetcher).not.toHaveBeenCalled();
});
