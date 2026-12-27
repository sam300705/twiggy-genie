import type { Dish, Profile } from "../../shared/contracts/index.js";
export function constraints(text: string, p: Profile) {
  const t = text
    .toLowerCase()
    .replace(/tree[ -]nuts?/g, "tree_nut")
    .replace(/\bsoya\b/g, "soy");
  const cap = Number(
    t
      .replace(/\d+\s*min\w*/g, "")
      .match(
        /(?:under|below|within|budget|₹|rs\.?|max)\s*₹?\s*(\d+)|\b(\d+) ke andar/,
      )
      ?.slice(1)
      .find(Boolean) ?? Infinity,
  );
  const budget = Math.min(cap, p.budget ?? Infinity);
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
  const avoid = new Set([
    ...p.allergens,
    ...[
      "dairy",
      "soy",
      "peanut",
      "tree_nut",
      "shellfish",
      "gluten",
      "egg",
    ].filter((a) =>
      new RegExp(
        "(?:no |without |allergic to |avoid |exclude )" +
          a +
          "|" +
          a +
          "[ -]free",
      ).test(t),
    ),
  ]);
  const words = (
    t.match(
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
