import { expect, it } from "vitest";
import { cap, room } from "../../web/src/Discovery.js";
import {
  recommendations,
  requestedTotal,
} from "../../web/src/Recommendations.js";

it("distinguishes unset, exhausted and exceeded caps and computes in paise", () => {
  expect(cap(null)).toBe("No cap");
  expect(cap()).toBe("No cap");
  expect(cap(0)).toBe("₹0");
  expect(room(0, 0)).toBe("₹0 left");
  expect(room(10.2, 9.95)).toBe("₹0.25 left");
  expect(room(250, 286)).toBe("₹36 over");
});
it("uses explicit quantity, price and ID and declines incomplete evidence", () => {
  const line =
    "1 · Rice · D0452 · ₹12.35 · 18 min · spice 4/5 · allergens: none listed";
  const [dish] = recommendations(line + "\nQuantity requested: 3.").cards;
  expect(requestedTotal(dish)).toBe(37.05);
  expect(dish.add).toBe("Add 3 D0452");
  expect(recommendations(line.split("spice")[0]).cards).toEqual([]);
  expect(recommendations(line.replace("none listed", "unknown")).cards).toEqual(
    [],
  );
});
