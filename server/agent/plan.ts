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
    food
      .replace(/\b(?:at|from)\s+[a-z]+\s+[a-z]+\s+\d+\b/g, "")
      .replace(/\bbiriyanis?\b/g, "biryani")
      .replace(/\bpanir\b/g, "paneer")
      .replace(/\bdosai\b/g, "dosa")
      .replace(/\bschezu?an\b/g, "schezwan")
      .replace(/\bchili\b/g, "chilli")
      .replace(/\bnoodle\b/g, "noodles")
      .match(/\b[a-z]+\b/g) ?? [];
  return tokens
    .map((w) => (dishTerms.has(w) ? w : w.replace(/s$/, "")))
    .filter((w) => dishTerms.has(w));
}

export function constraints(text: string, p: Profile) {
  const t = text
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/\bnon[ -]?(?:veg|vegetarian)\b/g, "nonveg")
    .replace(/tree[ -]nuts?/g, "tree_nut")
    .replace(/\bsoya\b/g, "soy")
    .replace(/\bmilk\b/g, "dairy")
    .replace(/\b(\d+(?:\.\d{1,2})?)\s*(?:rupees?|rs)\b/g, "₹$1")
    .replace(/\bbudget (?:of|is)\s+/g, "budget ");
  const caps = Array.from(
    t
      .replace(/\d+\s*min\w*/g, "")
      .matchAll(
        /(?:under|below|within|budget|₹|rs\.?|max)\s*₹?\s*(\d+(?:\.\d{1,2})?)|\b(\d+) ke andar/g,
      ),
    (m) => Number(m[1] ?? m[2]),
  );
  const budget = Math.min(...caps, p.budget ?? Infinity);
  const eta = Math.min(
    ...Array.from(t.matchAll(/(\d+)\s*min/g), (m) => Number(m[1])),
  );
  const count = t.match(
    /(?:^|\b(?:order|add|get|for|switch to|replace with)\s+(?:me\s+)?)(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:min|ke andar|rupees?|rs\b))/,
  )?.[1];
  const qty = count
    ? /^\d/.test(count)
      ? Number(count)
      : [
          "",
          "one",
          "two",
          "three",
          "four",
          "five",
          "six",
          "seven",
          "eight",
          "nine",
          "ten",
        ].indexOf(count)
    : 1;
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
    String.raw`\b(?:no|without|allergic to|avoid|exclude|excluding|bina)\s+${list}|${list}(?:[ -]free|\s+allerg(?:y|ies)|\s+mat (?:dalna|daalna))\b`,
    "g",
  );
  const food = t.replace(named, (clause) => {
    for (const match of clause.matchAll(new RegExp(allergen, "g")))
      avoid.add(match[0].replace(/s$/, ""));
    return "";
  });
  const words = dishWords(food);
  const dessert = /\b(?:desserts?|sweets?|mithais?)\b(?![ -]+corn\b)/.test(food);
  const mild = /\b(?:mild|less spicy|not (?:too )?spicy|non[ -]?spicy)\b/.test(
    t,
  );
  const spicy = !mild && /\bspicy\b/.test(t);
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
      (!spicy || d.spice_level >= 3) &&
      (!mild || d.spice_level <= 2) &&
      (!dessert || dessertName.test(d.name))
    );
  }
  return { budget, eta, qty, diet, avoid, words, dessert, safe, matches };
}
