export type Diet = "veg" | "nonveg" | "jain";
export interface Profile {
  city: string;
  diet: Diet;
  allergens: string[];
  budget?: number | null;
}
export type SearchLimits = Partial<
  Pick<Profile, "diet" | "budget" | "allergens">
>;
export interface SearchContext {
  profile: Profile;
  temporary: SearchLimits;
  cart_budget: number | null;
  effective: Profile;
  cart_revision: number;
}
export interface Address {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
}
export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  price: number;
  veg_type: "veg" | "egg" | "nonveg";
  allergens: string[];
  jain_friendly: boolean;
  rating: number;
  spice_level: number;
  prep_minutes: number;
  eta_minutes: number;
  eligible: boolean;
  reasons: string[];
}
export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  is_open: boolean;
  dishes: Dish[];
}
export interface Line {
  dish_id: string;
  name: string;
  quantity: number;
  price: number;
}
export interface Cart {
  revision: number;
  restaurant_id: string | null;
  items: Line[];
  total: number;
  remaining_budget: number | null;
  eta_minutes: number;
  eligible: boolean;
}
export interface Review extends Cart {
  confirmation_id: string;
  expires_at: string;
  address: Address;
  step: 1 | 2;
  steps: 1 | 2;
}
export interface Order extends Cart {
  order_id: string;
  status:
    | "PLACED"
    | "ACCEPTED"
    | "PREPARING"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "CANCELLED";
  cancellable: boolean;
  placed_at: string;
}
export interface Failure {
  error: { code: string; message: string; recovery?: string };
}
export interface Edit {
  operation?: "add" | "set" | "replace" | "clear";
  dish_id?: string;
  quantity?: number;
  replace_dish_id?: string;
  expected_revision?: number;
  request_id?: string;
  restaurant_id?: string;
}
export interface Search {
  city?: string;
  query?: string;
  diet?: Diet;
  allergens?: string[];
  max_price?: number;
  max_eta?: number;
  cuisine?: string;
  min_rating?: number;
  price_band?: number;
  cursor?: string;
}
export interface Tools {
  search_restaurants: [
    Search,
    {
      restaurants: Restaurant[];
      next_cursor?: string | null;
      blocking_allergen?: string;
      /** True only when the requested cuisine has no open menu in the delivery city. */
      cuisine_unavailable?: boolean;
    },
  ];
  get_menu: [Search & { restaurant_id: string }, { dishes: Dish[] }];
  add_to_cart: [Edit, Cart];
  view_cart: [{}, Cart];
  preview_order: [
    { address_id?: string; expected_revision?: number; budget?: number },
    Review,
  ];
  place_order: [
    { confirmation_id: string; request_id?: string },
    Order | (Review & { code: "SECOND_CONFIRMATION_REQUIRED" }),
  ];
  track_order: [{ order_id: string }, Order];
  cancel_order: [{ order_id: string; reason?: string }, Order];
}
export type ChatInput = { message: string } | { approve: string };
export interface MealSuggestion {
  restaurant_id: string;
  restaurant_name: string;
  items: (Line & { allergens: string[]; spice_level: number })[];
  total: number;
  eta_minutes: number;
  reason: string;
}
export interface AddMeal {
  restaurant_id: string;
  expected_revision: number;
  request_id: string;
  items: Pick<Line, "dish_id" | "quantity" | "price">[];
}
export interface Events {
  meal_suggestions: { cart_revision: number; meals: MealSuggestion[] };
  text: { text: string };
  tool_started: { name: keyof Tools };
  tool_finished: { name: keyof Tools; ok: boolean };
  cart_updated: Cart;
  review_required: Review;
  order_updated: Order;
  error: Failure;
  done: { mode: "limited" | "gemini" };
}
