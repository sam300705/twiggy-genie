import {
  normalizeSearch as normalize,
  dessertName,
  dishTerms,
} from "./foods.js";
import type {
  Address,
  Dish,
  Profile,
  Restaurant,
  Search,
} from "../../shared/contracts/index.js";
import type { PoolClient } from "pg";
import { fail, allergens, diet } from "../auth/index.js";
const centers: Record<string, [number, number]> = {
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  Delhi: [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Chennai: [13.0827, 80.2707],
  Pune: [18.5204, 73.8567],
};
export function simulated(city: string): Address {
  const [lat, lng] = centers[city];
  return { id: "simulation", label: "Simulated city centre", city, lat, lng };
}
type Store = Omit<Restaurant, "dishes"> & {
  lat: number;
  lng: number;
  price_band: number;
};
export function travel(a: Address, b: Store) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return Math.ceil((2 * 6371 * Math.asin(Math.sqrt(Math.min(1, h))) * 60) / 20);
}
const ingredients: Record<string, RegExp> = {
  egg: /\beggs?\b/i,
  dairy: /\b(milk|paneer|butter|cheese|ghee|curd|cream|lassi|yogurt)\b/i,
  peanut: /\b(peanuts?|groundnuts?)\b/i,
  tree_nut: /\b(almonds?|cashews?|walnuts?|pistachios?)\b/i,
  soy: /\b(soya?|tofu)\b/i,
  gluten: /\b(wheat|maida)\b/i,
  shellfish: /\b(prawns?|shrimp|crab)\b/i,
};
export function assess(
  d: Dish,
  r: Store,
  p: Profile,
  a: Address,
  q: Search = {},
): Dish {
  const reasons: string[] = [];
  if (!r.is_open) reasons.push("CLOSED");
  if (r.city !== a.city || r.city !== p.city) reasons.push("CITY_CONFLICT");
  if (
    !allergens.safeParse(d.allergens).success ||
    new Set(d.allergens).size !== d.allergens.length ||
    !allergens.safeParse(p.allergens).success ||
    !diet.safeParse(p.diet).success ||
    (q.allergens !== undefined && !allergens.safeParse(q.allergens).success) ||
    (q.diet !== undefined && !diet.safeParse(q.diet).success) ||
    !["egg", "veg", "nonveg"].includes(d.veg_type) ||
    typeof d.jain_friendly !== "boolean"
  )
    reasons.push("UNKNOWN_SAFETY");
  else {
    if (
      [p.diet, q.diet].some(
        (v) =>
          v &&
          v !== "nonveg" &&
          (d.veg_type !== "veg" || (v === "jain" && !d.jain_friendly)),
      )
    )
      reasons.push("DIET_CONFLICT");
    if (
      [...p.allergens, ...(q.allergens || [])].some(
        (x) =>
          d.allergens.includes(x) ||
          ingredients[x].test(d.name) ||
          (x === "egg" && d.veg_type === "egg"),
      )
    )
      reasons.push("ALLERGEN_CONFLICT");
  }
  if (d.price > Math.min(p.budget ?? Infinity, q.max_price ?? Infinity))
    reasons.push("BUDGET_EXCEEDED");
  return {
    ...d,
    eta_minutes: d.prep_minutes + travel(a, r),
    eligible: !reasons.length,
    reasons,
  };
}
export async function catalog(
  db: PoolClient,
  city: string | null,
  store?: string,
  ids?: string[],
) {
  return (
    await db.query(
      `select r.data as r,d.data || jsonb_build_object('price',d.paise/100.0) as d from restaurants r join dishes d on d.restaurant=r.id
where ($1::text is null or r.data->>'city'=$1) and ($2::text is null or r.id=$2) and ($3::text[] is null or d.id=any($3)) order by r.id,d.id ${ids ? "for share of r,d" : ""}`,
      [city, store, ids],
    )
  ).rows as { r: Store; d: Dish }[];
}
export async function discover(
  db: PoolClient,
  p: Profile,
  a: Address,
  q: Search & { restaurant_id?: string },
) {
  const rows = await catalog(
    db,
    q.restaurant_id ? null : p.city,
    q.restaurant_id,
  );
  if (q.restaurant_id && !rows.length)
    fail("NO_MATCH", "Unknown restaurant", 404);
  const query = normalize(q.query || "");
  // Never turn a non-empty unrecognized query into an unfiltered listing.
  const requestedCuisine = normalize(q.cuisine ?? "");
  if ((q.query && !query) || (q.cuisine && !requestedCuisine))
    return q.restaurant_id
      ? { dishes: [] }
      : { restaurants: [], next_cursor: null };
  const terms = query.split(" ");
  // A dish search for dosa should not match every item from Dosa House.
  // A named venue or cuisine remains searchable in its own right.
  const foodOnly = terms.every(
    (t) => dishTerms.has(t) || t === "dessert" || t === "veg" || t === "peanut",
  );
  const groups = new Map<string, Restaurant>();
  // Check the open catalog independently of eligibility, paging and search
  // terms. An empty filtered page alone is never evidence of a missing cuisine.
  const unavailable =
    !!requestedCuisine &&
    !rows.some(
      ({ r }) =>
        r.is_open &&
        r.city === p.city &&
        normalize(r.cuisine).includes(requestedCuisine),
    );
  // Intersect labels across otherwise eligible matches. Never return a
  // rejected dish or infer an allergy conflict from an empty city menu.
  let commonBlockers: string[] | undefined;
  const scores = new Map<string, number>();
  const compare = (a: Dish, b: Dish) =>
    scores.get(b.id)! - scores.get(a.id)! ||
    b.rating - a.rating ||
    a.eta_minutes - b.eta_minutes ||
    a.price - b.price ||
    a.id.localeCompare(b.id);
  for (const { r, d } of rows) {
    const item = assess(d, r, p, a, q);
    // A menu can include ineligible dishes, but never emit invalid metadata
    // or turn missing labels into an apparently valid empty declaration.
    if (item.reasons.includes("UNKNOWN_SAFETY")) continue;
    if (
      (q.city && q.city !== r.city) ||
      (requestedCuisine && !normalize(r.cuisine).includes(requestedCuisine)) ||
      (q.price_band !== undefined && r.price_band !== q.price_band) ||
      r.rating < (q.min_rating ?? 0) ||
      item.eta_minutes > (q.max_eta ?? Infinity)
    )
      continue;
    const name = normalize(d.name),
      store = normalize(r.name),
      cuisine = normalize(r.cuisine);
    const hay = [
      name,
      store,
      cuisine,
      d.id.toLowerCase(),
      r.id.toLowerCase(),
    ].join(" ");
    if (
      !terms.every((word) => {
        if (word === "dessert") return dessertName.test(d.name);
        if (/^[dr]\d+$/.test(word))
          return word === d.id.toLowerCase() || word === r.id.toLowerCase();
        if (foodOnly) return name.split(" ").includes(word);
        return hay.includes(word);
      })
    )
      continue;
    if (!q.restaurant_id && !item.eligible) {
      if (
        item.reasons.length === 1 &&
        item.reasons[0] === "ALLERGEN_CONFLICT"
      ) {
        commonBlockers = (
          commonBlockers ?? [...p.allergens, ...(q.allergens ?? [])]
        ).filter((label) => item.allergens.includes(label));
      }
      continue;
    }
    scores.set(
      d.id,
      query === name || query === store
        ? 3
        : query && name.includes(query)
          ? 2
          : query && cuisine.includes(query)
            ? 1
            : 0,
    );
    if (!groups.has(r.id))
      groups.set(r.id, {
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        is_open: r.is_open,
        rating: r.rating,
        dishes: [],
      });
    groups.get(r.id)!.dishes.push(item);
  }
  const list = [...groups.values()];
  if (q.restaurant_id) return { dishes: list[0]?.dishes || [] };
  for (const r of list) r.dishes.sort(compare);
  list.sort(
    (a, b) =>
      scores.get(b.dishes[0].id)! - scores.get(a.dishes[0].id)! ||
      b.rating - a.rating ||
      compare(a.dishes[0], b.dishes[0]) ||
      a.id.localeCompare(b.id),
  );
  const i = Number(q.cursor || 0);
  return {
    restaurants: list.slice(i, i + 10),
    ...(unavailable ? { cuisine_unavailable: true } : {}),
    ...(!list.length && commonBlockers?.length
      ? { blocking_allergen: commonBlockers[0] }
      : {}),
    next_cursor: i + 10 < list.length ? String(i + 10) : null,
  };
}
