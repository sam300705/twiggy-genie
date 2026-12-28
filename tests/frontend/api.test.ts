import { it, expect } from "vitest";
import { stream, validReview } from "../../web/src/api.js";
import type { Review } from "../../shared/contracts/index.js";
const bytes = (s: string) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const byte of new TextEncoder().encode(s))
        c.enqueue(Uint8Array.of(byte));
      c.close();
    },
  });
it("handles fragmented UTF8 and CRLF boundaries", async () => {
  const seen: unknown[] = [];
  await stream(
    bytes(
      'event: text\r\ndata: {"text":"₹456"}\r\n\r\nevent: done\ndata: {"mode":"limited"}\n\n',
    ),
    (e, d) => seen.push([e, d]),
  );
  expect(seen).toEqual([
    ["text", { text: "₹456" }],
    ["done", { mode: "limited" }],
  ]);
});
it("detects missing done", async () => {
  await expect(stream(bytes(""), () => {})).rejects.toThrow("interrupted");
});
const review = {
  revision: 3,
  eligible: true,
  expires_at: new Date(1000).toISOString(),
  total: 2000,
  step: 1,
  steps: 1,
} as Review;
it("rejects stale and expired previews", () => {
  expect(validReview(review, 3, 999)).toBe(true);
  expect(validReview(review, 3, 1000)).toBe(false);
  expect(validReview(review, 4, 999)).toBe(false);
});
it("requires challenge above threshold", () => {
  expect(validReview({ ...review, step: 2 }, 3, 0)).toBe(false);
  expect(validReview({ ...review, total: 2001, steps: 2, step: 2 }, 3, 0)).toBe(
    true,
  );
  expect(validReview({ ...review, total: 2001 }, 3, 0)).toBe(false);
  expect(validReview({ ...review, total: 2001, steps: 2 }, 3, 0)).toBe(true);
});

import { recommendations } from "../../web/src/Recommendations.js";
it("distinguishes identical dish names and keeps surrounding text", () => {
  const line =
    "1 · Rice · D0452 · ₹286 · 19 min · spice 4/5 · allergens: soy, dairy";
  const result = recommendations(
    line + "\n" + line.replace("D0452", "D0455") + "Choose a dish.",
  );
  expect(result.cards.map((x) => x.id)).toEqual(["D0452", "D0455"]);
  expect(result.prose).toBe("Choose a dish.");
  expect(recommendations("Do not add D0452").cards).toEqual([]);
});

it("keeps requested quantities explicit on the Add button", () => {
  const line =
    "1 · Chicken Biryani · D0479 · ₹286 · 19 min · spice 4/5 · allergens: none listed";
  expect(recommendations(line).cards[0].add).toBe("Add D0479");
  expect(recommendations(line + "\nQuantity requested: 2.").cards[0].add).toBe(
    "Add 2 D0479",
  );
});
