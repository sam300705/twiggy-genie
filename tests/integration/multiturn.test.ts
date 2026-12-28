import { afterEach, beforeEach, expect, it, vi } from "vitest";
import cases from "../../handoff/twiggy_genie_v1/intents.json";
import { journey } from "../../eval/journey-session.js";

const first = cases[0];
beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1:3000");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ token: "fixture" })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("blocks a remote origin before authentication", () => {
  vi.stubEnv("APP_ORIGIN", "http://127.0.0.1.example.org");
  expect(() => journey(first, new Set())).toThrow(/loopback/);
  expect(fetch).not.toHaveBeenCalled();
});
it("rejects a changed profile or substituted first message", async () => {
  const j = journey(first, new Set());
  await expect(j.start({ ...first.profile, allergens: [] })).rejects.toThrow();
  const api = await j.start(first.profile);
  await expect(api("chat", { message: "show any dishes" })).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("cannot earn credit from a single turn or a failed request", async () => {
  const j = journey(first, new Set());
  const api = await j.start(first.profile);
  await api("chat", { message: first.text });
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(api("chat", { message: "review" })).rejects.toThrow(/503/);
  expect(j.verify).toThrow();
  expect(j.turns).toEqual([1]);
});
it("requires separate identities and both controls for exceptional cases", async () => {
  for (const test of cases.filter((c) => [5, 6].includes(c.id))) {
    const j = journey(test, new Set());
    const api = await j.start(test.profile);
    await api("chat", { message: test.text });
    await api("chat", { message: "show any dishes" });
    expect(j.verify).toThrow();
    await expect(j.start(test.profile)).rejects.toThrow();
    expect(j.verify).toThrow();
  }
});
