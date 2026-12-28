import { z } from "zod";
import { city, diet, allergens, money, address } from "../auth/index.js";
import type { Tools } from "../../shared/contracts/index.js";
const text = z.string().trim().min(1).max(200),
  num = z.number(),
  int = z.int().nonnegative(),
  bool = z.boolean(),
  restaurant_id = z.string().regex(/^R\d{3}$/),
  dish_id = z.string().regex(/^D\d{4}$/),
  expected_revision = int.optional(),
  request_id = text.optional(),
  confirmation_id = text,
  order_id = z.uuid();
const search = z
  .strictObject({
    city,
    query: text,
    diet,
    allergens,
    max_price: money,
    max_eta: int,
    cuisine: text,
    min_rating: num.min(0).max(5),
    price_band: int.min(1).max(4),
    cursor: z.string().regex(/^\d{1,4}$/),
  })
  .partial();
export const mealInput = z.strictObject({
  restaurant_id,
  expected_revision: int,
  request_id: z.uuid(),
  items: z
    .array(
      z.strictObject({ dish_id, quantity: int.min(1).max(99), price: money }),
    )
    .min(2)
    .max(4)
    .refine(
      (items) =>
        new Set(items.map((item) => item.dish_id)).size === items.length,
      "Use one line per dish",
    ),
});
export const inputs = {
  search_restaurants: search,
  get_menu: search.extend({ restaurant_id }),
  add_to_cart: z.strictObject({
    operation: z.enum(["add", "set", "replace", "clear"]).optional(),
    dish_id: dish_id.optional(),
    quantity: int.max(99).optional(),
    restaurant_id: restaurant_id.optional(),
    replace_dish_id: dish_id.optional(),
    expected_revision,
    request_id,
  }),
  view_cart: z.strictObject({}),
  preview_order: z.strictObject({
    address_id: text.optional(),
    expected_revision,
    budget: money.optional(),
  }),
  place_order: z.strictObject({ confirmation_id, request_id }),
  track_order: z.strictObject({ order_id }),
  cancel_order: z.strictObject({ order_id, reason: text.optional() }),
} satisfies Record<keyof Tools, z.ZodObject>;
const dishes = z.array(
  z.object({
    id: dish_id,
    restaurant_id,
    name: text,
    price: num,
    veg_type: z.enum(["veg", "egg", "nonveg"]),
    allergens,
    jain_friendly: bool,
    rating: num,
    spice_level: int,
    prep_minutes: int,
    eta_minutes: int,
    eligible: bool,
    reasons: z.array(text),
  }),
);
const cart = z.object({
  revision: int,
  restaurant_id: restaurant_id.nullable(),
  items: z.array(z.object({ dish_id, name: text, quantity: int, price: num })),
  total: num,
  remaining_budget: num.nullable(),
  eta_minutes: int,
  eligible: bool,
});
const step = z.union([z.literal(1), z.literal(2)]);
const review = cart.extend({
  confirmation_id,
  expires_at: z.iso.datetime(),
  address: address.extend({ id: text }),
  step,
  steps: step,
});
const order = cart.extend({
  order_id,
  status: z.enum([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  cancellable: bool,
  placed_at: z.iso.datetime(),
});
export const outputs = {
  search_restaurants: z.object({
    restaurants: z.array(
      z.object({
        id: restaurant_id,
        name: text,
        city,
        cuisine: text,
        rating: num,
        is_open: bool,
        dishes,
      }),
    ),
    next_cursor: text.nullish(),
    blocking_allergen: text.optional(),
    cuisine_unavailable: bool.optional(),
  }),
  get_menu: z.object({ dishes }),
  view_cart: cart,
  add_to_cart: cart,
  preview_order: review,
  track_order: order,
  cancel_order: order,
  place_order: z.union([
    order,
    review.extend({ code: z.literal("SECOND_CONFIRMATION_REQUIRED") }),
  ]),
};
