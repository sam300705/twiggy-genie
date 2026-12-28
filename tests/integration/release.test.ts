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

it("requires matching client, release, readiness and MCP method", async () => {
  const request = async (
    url: Parameters<typeof fetch>[0],
    options?: RequestInit,
  ) => {
    expect(options?.redirect).toBe("manual");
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
  expect(await verifyRelease(origin, sha, html, request)).toEqual([]);
  expect(
    await verifyRelease(
      origin,
      "b".repeat(40),
      html.replace("main.css", "old.css"),
      request,
    ),
  ).toHaveLength(2);
  expect(
    await verifyRelease(
      origin,
      sha,
      html,
      async () => new Response(null, { status: 302 }),
    ),
  ).toHaveLength(4);
});
