import type { Dish } from "../../shared/contracts/index.js";
import type { constraints } from "./plan.js";

type Parsed = ReturnType<typeof constraints>;
export interface Meal {
  words: string[];
  dessert: boolean;
  qty: number;
  eta?: number;
  heat?: "mild" | "spicy";
  rank?: "price" | "eta";
  restaurant?: string;
  unresolved?: boolean;
  cuisine?: string;
}

// Store only bounded canonical fields, never a copy of the utterance.
export function refine(c: Parsed, previous?: Meal, sameStore?: string) {
  const { t } = c;
  const cuisine = t.match(
    /\b(chinese|north indian|south indian|street food|seafood)\b/,
  )?.[1];
  const rank = /\b(cheaper|cheapest|lowest price)\b/.test(t)
    ? "price"
    : /\b(faster|fastest|quickest|sooner)\b/.test(t)
      ? "eta"
      : undefined;
  const heat =
    c.mild || /\b(light|milder)\b/.test(t)
      ? "mild"
      : c.spicy
        ? "spicy"
        : undefined;
  const different =
    c.words.some((w) => !previous?.words.includes(w)) ||
    (c.dessert && !previous?.dessert) ||
    (cuisine && cuisine !== previous?.cuisine);
  // Explicitly widen the choice of dish and venue, not how many people
  // are eating or when the food is needed. Session limits persist separately.
  const restart = /\b(?:new search|start over)\b/.test(t);
  const alternatives = !restart && /\bany (?:dish(?:es)?|food)\b/.test(t);
  const broad =
    restart || alternatives || /\b(?:any meal|something else)\b/.test(t);
  const correction =
    c.corrected || /\b(instead|actually|rather|change to)\b/.test(t);
  const keep = previous && !broad && (!different || correction);
  const prior = keep ? previous : undefined;
  const limits = alternatives ? previous : prior;
  const other = /\b(?:other|another|different|any) restaurants?\b/.test(t);
  const meal: Meal = {
    words: prior && !different ? prior.words : [...new Set(c.words)],
    dessert: c.dessert || (!different && !!prior?.dessert),
    qty: c.count ?? limits?.qty ?? 1,
    eta: Number.isFinite(c.eta) ? c.eta : limits?.eta,
    heat: heat ?? limits?.heat,
    rank: rank ?? prior?.rank,
    unresolved: prior?.unresolved && !other && !c.restaurant && !sameStore,
    restaurant: other
      ? undefined
      : (c.restaurant ?? sameStore ?? prior?.restaurant),
    cuisine: cuisine ?? prior?.cuisine,
  };
  return {
    meal,
    alternatives,
    fresh:
      !keep ||
      !!different ||
      (!!previous && meal.restaurant !== previous.restaurant),
  };
}

export function ranked(items: Dish[], meal: Meal, cartStore?: string | null) {
  const priority =
    meal.rank === "price"
      ? "price"
      : meal.rank === "eta"
        ? "eta_minutes"
        : undefined;
  const seen = new Set<string>();
  return [...new Map(items.map((d) => [d.id, d])).values()]
    .sort(
      (a, b) =>
        (priority ? a[priority] - b[priority] : 0) ||
        b.rating - a.rating ||
        a.price - b.price ||
        Number(b.restaurant_id === cartStore) -
          Number(a.restaurant_id === cartStore) ||
        a.id.localeCompare(b.id),
    )
    .filter((d) => {
      // Identical menu lines at one venue can have different inventory IDs.
      const key = JSON.stringify([
        d.restaurant_id,
        d.name,
        d.price,
        d.eta_minutes,
        d.spice_level,
        [...d.allergens].sort(),
      ]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}
export function explain(d: Dish, meal: Meal, cartStore?: string | null) {
  const by =
    meal.rank === "price"
      ? "lowest price"
      : meal.rank === "eta"
        ? "shortest listed ETA"
        : "highest rating";
  return (
    "\nSorted by " +
    by +
    ". First choice: ₹" +
    d.price +
    " × " +
    meal.qty +
    " = ₹" +
    d.price * meal.qty +
    ", " +
    d.eta_minutes +
    " min, rating " +
    d.rating +
    "/5." +
    (cartStore ? " Ties favor your cart’s restaurant." : "") +
    " Check allergens with the restaurant."
  );
}

const positions = ["first", "second", "third", "fourth", "fifth", "sixth"];
const ordinal =
  /\b(first|second|third|fourth|fifth|sixth|[1-6](?:st|nd|rd|th))\b/g;
export function hasReference(text: string) {
  return !!text.match(ordinal) || /\bd\s*[-#]?\d/i.test(text);
}

// Select before revalidating. Do not compress the last display by eligibility.
export function resolve(c: Parsed, displayed: Dish[], requireId: boolean) {
  const { t } = c;
  const ids = t.match(/\bd\d{4}\b/g) ?? [];
  const refs = t.match(ordinal) ?? [];
  const mild = /\bmilder\b/.test(t);
  const specific = ids.length + refs.length + Number(mild);
  if (specific > 1 || (requireId && refs.length > 0) || c.restaurant) return;
  // Only accept a complete edit grammar. In particular a malformed ID,
  // unsupported quantity, negation or conditional cannot fall back to a name.
  if (/\bdo\b/.test(t) && !c.count) return;
  const rest = t
    .replace(/^(?:add|switch|replace)\b(?: to| with)?\s*/, "")
    .replace(/\b(?:please|the|one|servings|wala|wali|option)\b/g, " ")
    .replace(
      /\b(?:two|three|four|five|six|seven|eight|nine|ten|\d+|do)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  if (ids.length)
    return rest === ids[0]
      ? displayed.find((d) => d.id.toLowerCase() === rest)
      : undefined;
  if (refs.length) {
    const ref = refs[0]!;
    const index = positions.indexOf(ref);
    if (rest !== ref) return;
    if (index >= 0) return displayed[index];
    const numeric = ["1st", "2nd", "3rd", "4th", "5th", "6th"].indexOf(ref);
    return displayed[numeric];
  }
  if (mild && rest !== "milder") return;
  if (
    !mild &&
    (!c.words.length ||
      rest
        .split(" ")
        .some(
          (w) => !c.words.includes(w) && !c.words.includes(w.replace(/s$/, "")),
        ))
  )
    return;
  const minimum = Math.min(...displayed.map((d) => d.spice_level));
  const options = displayed.filter((d) =>
    mild ? d.spice_level === minimum : c.matches(d),
  );
  if (options.length === 1) return options[0];
}
