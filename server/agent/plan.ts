import type { Dish, Profile } from "../../shared/contracts/index.js";
export function constraints(text: string, p: Profile) {
  const t = text
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/\bnon[ -]?(?:veg|vegetarian)\b/g, "nonveg")
    .replace(/tree[ -]nuts?/g, "tree_nut")
    .replace(/\bsoya\b/g, "soy");
  const caps = Array.from(
    t
      .replace(/\d+\s*min\w*/g, "")
      .matchAll(
        /(?:under|below|within|budget|₹|rs\.?|max)\s*₹?\s*(\d+(?:\.\d{1,2})?)|\b(\d+) ke andar/g,
      ),
    (m) => Number(m[1] ?? m[2]),
  );
  const budget = Math.min(...caps, p.budget ?? Infinity);
  const eta = Number(t.match(/(\d+)\s*min/)?.[1] ?? Infinity);
  const qty = Number(
    t.match(/(?:order|add|get|for)\s+(\d+)/)?.[1] ??
      (/for two|two specials/.test(t) ? 2 : 1),
  );
  const diet: Profile["diet"] =
    p.diet === "jain" || /jain/.test(t)
      ? "jain"
      : p.diet === "veg" || /vegetarian|\bveg\b/.test(t)
        ? "veg"
        : "nonveg";
  const avoid = new Set(p.allergens);
  // Consume only named exclusions so "no egg" isn't interpreted as an egg order.
  const allergen = "(?:dairy|soy|peanuts?|tree_nut|shellfish|gluten|eggs?)";
  const named = new RegExp(
    String.raw`\b(?:no|without|allergic to|avoid|exclude|excluding)\s+${allergen}\b(?:\s*(?:,\s*(?:and\s+)?|and\s+|or\s+|&\s*)${allergen}\b)*|\b${allergen}[ -]free\b`,
    "g",
  );
  const food = t.replace(named, (clause) => {
    for (const match of clause.matchAll(new RegExp(allergen, "g")))
      avoid.add(match[0].replace(/s$/, ""));
    return "";
  });
  const words = (
    food.match(
      /\b(?:chicken|paneer|biryani|biryanis|egg|fried|rice|prawn|curry|dosa|pizza|burger|specials?|idli|dal|naan|pasta|thali)\b/g,
    ) ?? []
  ).map((w) => w.replace(/biryanis/, "biryani").replace(/specials/, "special"));
  function safe(d: Dish) {
    return (
      d.eligible &&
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
      (!/spicy/.test(t) || d.spice_level >= 3) &&
      (!/dessert/.test(t) ||
        /jamun|kheer|ice cream|rasmalai|cake|jalebi|halwa|kulfi/i.test(d.name))
    );
  }
  return { budget, eta, qty, diet, avoid, words, safe, matches };
}
