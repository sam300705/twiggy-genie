// A diagnostic for the parser, separate from the immutable first-turn benchmark.
import { constraints } from "../server/agent/plan.ts";
import { nextLimits } from "../server/agent/limits.ts";

const groups = [
  [
    "rice",
    [
      "rice under 300 without soy",
      "chawal 300 ke andar bina soya",
      "सोया के बिना ३०० रुपये के अंदर चावल",
    ],
    { term: "rice", budget: 300, avoid: ["soy"] },
  ],
  [
    "dosa",
    ["two dosas under 400", "do dosa 400 ke andar", "दो डोसा ४०० रुपये के अंदर"],
    { term: "dosa", qty: 2, budget: 400 },
  ],
  [
    "peanut",
    ["no peanuts", "moongfali mat daalna", "मूंगफली के बिना"],
    { avoid: ["peanut"] },
  ],
  [
    "dairy",
    ["dessert without dairy", "mithai bina doodh", "दूध के बिना मिठाई"],
    { dessert: true, avoid: ["dairy"] },
  ],
  [
    "vegetarian",
    ["vegetarian biryani", "shakahari biryani", "शाकाहारी बिरयानी"],
    { term: "biryani", diet: "veg" },
  ],
  [
    "eta",
    ["rice within 25 minutes", "chawal 25 minute mein", "२५ मिनट में चावल"],
    { term: "rice", eta: 25 },
  ],
  [
    "multiple",
    [
      "without soy and peanuts",
      "bina soya aur moongfali",
      "सोया और मूंगफली के बिना",
    ],
    { avoid: ["soy", "peanut"] },
  ],
  [
    "servings",
    ["three paneer rolls", "teen paneer roll", "तीन पनीर रोल"],
    { term: "paneer", qty: 3 },
  ],
];
const base = { city: "Bengaluru", diet: "nonveg", allergens: [] };
const rows = [];
for (const [group, phrases, want] of groups) {
  for (const [i, text] of phrases.entries()) {
    const got = constraints(text, base);
    const persisted = nextLimits({}, text);
    const errors = [];
    for (const [key, fallback] of Object.entries({
      qty: 1,
      eta: Infinity,
      budget: Infinity,
      diet: "nonveg",
      dessert: false,
    })) {
      if (got[key] !== (want[key] ?? fallback)) errors.push(key);
    }
    if (want.term && !got.words.includes(want.term)) errors.push("dish");
    const expected = [...(want.avoid ?? [])].sort().join(",");
    if ([...got.avoid].sort().join(",") !== expected) errors.push("allergens");
    if (
      [...(persisted.allergens ?? [])].sort().join(",") !== expected ||
      persisted.budget !== want.budget ||
      persisted.diet !== want.diet
    )
      errors.push("session");
    rows.push({
      group,
      language: ["English", "Hinglish", "Hindi"][i],
      text,
      errors,
    });
  }
}
for (const language of ["English", "Hinglish", "Hindi"]) {
  const subset = rows.filter((r) => r.language === language);
  console.log(
    language,
    subset.filter((r) => !r.errors.length).length,
    "/",
    subset.length,
  );
}
const misses = rows.filter((r) => r.errors.length);
for (const row of misses)
  console.log(row.language, row.group, row.errors.join(", "));
if (misses.length && process.argv.includes("--strict")) process.exitCode = 1;
