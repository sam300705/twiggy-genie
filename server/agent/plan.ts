import type { Meal } from "./intent.js";
import { interpret, servings } from "./language.js";
import type { Dish, Profile } from "../../shared/contracts/index.js";

// Keep dish descriptors separate from restaurant names and preference clauses.
const dishTerms = new Set(
  `chicken paneer biryani egg fried rice prawn curry dosa pizza burger special
   idli dal naan pasta thali mutton fish crab chilli manchurian schezwan hakka
   noodles masala butter chettinad lemon jeera tikka salad upma sambar vada
   bhaji chaat roll khichdi quinoa chole paratha jamun rasmalai custard brownie
   chikki chocolate gulab fruit corn regular combo large`.split(/\s+/),
);
const dessertName =
  /^(?:gulab jamun|rasmalai|fruit custard|chocolate brownie|peanut chikki)(?: \((?:regular|large|combo|special)\))?$/i;

function dishWords(food: string) {
  const tokens =
    food.replace(/\bbiriyanis?\b/g, "biryani").match(/\b[a-z]+\b/g) ?? [];
  return tokens
    .map((w) => (dishTerms.has(w) ? w : w.replace(/s$/, "")))
    .filter((w) => dishTerms.has(w));
}

export function constraints(text: string, p: Profile, meal?: Meal) {
  const { text: t, restaurant } = interpret(text);
  const caps = Array.from(
    t
      .replace(/\d+\s*min\w*/g, "")
      .matchAll(
        /(?:under|below|within|budget|₹|rs\.?|max)\s*₹?\s*(\d+(?:\.\d{1,2})?)|\b(\d+) ke andar/g,
      ),
    (m) => Number(m[1] ?? m[2]),
  );
  const budget = Math.min(...caps, p.budget ?? Infinity);
  const eta =
    meal?.eta ??
    Math.min(...Array.from(t.matchAll(/(\d+)\s*min/g), (m) => Number(m[1])));
  const count = servings(t);
  const qty = meal?.qty ?? count ?? 1;
  const diet: Profile["diet"] =
    p.diet === "jain" || /jain/.test(t)
      ? "jain"
      : p.diet === "veg" || /vegetarian|\bveg\b/.test(t)
        ? "veg"
        : "nonveg";
  const avoid = new Set(p.allergens);
  // Consume only named exclusions so "no egg" isn't interpreted as an egg order.
  const allergen = "(?:dairy|soy|peanuts?|tree_nut|shellfish|gluten|eggs?)";
  const list = String.raw`\b${allergen}\b(?:\s*(?:,\s*(?:and\s+)?|and\s+|or\s+|&\s*)${allergen}\b)*`;
  const named = new RegExp(
    String.raw`\b(?:no|without|allergic to|avoid|exclude|excluding|bina|allergy to|free of|do not add|no more)\s+${list}|${list}(?:[ -]free|\s+allerg(?:y|ies)|\s+(?:mat (?:dalna|daalna|add)|ke without|no(?: chahiye)?|se allergy|avoid))\b`,
    "g",
  );
  const remaining = t.replace(named, (clause) => {
    for (const match of clause.matchAll(new RegExp(allergen, "g")))
      avoid.add(match[0].replace(/s$/, ""));
    return "";
  });
  // Correct only food descriptors. The exclusion pass above sees the entire
  // message, so changing meals can never discard an allergy or a lower cap.
  const correction = remaining.match(
    /^(?:not )?([a-z ]+?)(?: no,?|,| instead)\s+(.+?)$/,
  );
  const corrected =
    correction &&
    dishWords(correction[1]).length &&
    dishWords(correction[2]).length &&
    (/^not /.test(remaining) || /\bno,? |\binstead /.test(remaining));
  const food = corrected ? correction[2] : remaining;
  const conflict = [...avoid].find((a) =>
    new RegExp("\\b" + a + "\\b").test(food),
  );
  const uncertain =
    /\b(?:allerg\w*|without|exclude|avoid|nuts?|mat|unsure|maybe|not sure|not allergic|no|except|excluding|cannot eat|do not eat)\b/.test(
      food,
    ) ||
    /\b(?:not allergic|no allergy|not without|no need to avoid|allow|include)\b/.test(
      t,
    ) ||
    (/\bnonveg\b/.test(t) && diet !== "nonveg") ||
    /\b(?:not (?:veg|jain)|no longer|not sure|allergy free|allergy safe)\b/.test(
      t,
    ) ||
    (!!conflict && remaining !== t);
  const words = meal?.words ?? dishWords(food);
  const dessert =
    meal?.dessert ??
    /\b(?:desserts?|sweets?|mithais?)\b(?![ -]+corn\b)/.test(food);
  const mild = meal
    ? meal.heat === "mild"
    : /\b(?:mild|less spicy|not (?:too )?spicy|non[ -]?spicy)\b/.test(t);
  const spicy = meal ? meal.heat === "spicy" : !mild && /\bspicy\b/.test(t);
  function safe(d: Dish) {
    return (
      d.eligible &&
      !uncertain &&
      !conflict &&
      Number.isInteger(qty) &&
      qty >= 1 &&
      qty <= 99 &&
      Array.isArray(d.allergens) &&
      d.price * qty <= budget &&
      d.eta_minutes <= eta &&
      (diet === "nonveg" ||
        (d.veg_type === "veg" && (diet !== "jain" || d.jain_friendly))) &&
      !d.allergens.some((a) => avoid.has(a)) &&
      !(avoid.has("shellfish") && /prawn|shrimp|crab/i.test(d.name)) &&
      !(avoid.has("dairy") && /paneer|butter|milk|cheese|curd/i.test(d.name))
    );
  }
  function matches(d: Dish) {
    return (
      safe(d) &&
      words.every((w) => d.name.toLowerCase().includes(w)) &&
      (!spicy || d.spice_level >= 3) &&
      (!mild || d.spice_level <= 2) &&
      (!dessert || dessertName.test(d.name))
    );
  }
  return {
    t,
    corrected: !!corrected,
    restaurant,
    count,
    conflict,
    uncertain,
    mild,
    spicy,
    budget,
    eta,
    qty,
    diet,
    avoid,
    words,
    dessert,
    safe,
    matches,
  };
}
