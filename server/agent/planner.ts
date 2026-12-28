import type {
  Dish,
  MealSuggestion,
  Profile,
  Restaurant,
} from "../../shared/contracts/index.js";
import { constraints } from "./plan.js";
import { interpret, servings } from "./language.js";
import type { connect } from "./mcp.js";

type Sort = "price" | "speed" | "heat" | "variety" | "rating";
export interface Plan {
  diners: number;
  unresolved?: boolean;
  families: string[][];
  heat?: "mild" | "spicy";
  eta?: number;
  store?: string;
  cuisine?: string;
  sort: Sort;
  previousStore?: string;
  previousTotal?: number;
  previousHeat?: number;
  previousEta?: number;
  maxTotal?: number;
}
const trigger =
  /\b(?:meals?|meal plan|dinner|lunch|breakfast|khana|khaana|thali plan|combo plan|people|persons?|diners?|log|logon|logo)\b|खाना|भोजन|लोग|मील/;
function parseMessage(message: string) {
  const { text, restaurant } = interpret(
    message.replace(/([a-z]+ [a-z]+ [\d०-९]{1,3})\s+(?:से|se)/gi, "at $1 "),
  );
  const t = text
    .replace(/\bdo ke liye\b/g, "two ke liye")
    .replace(/\bdo (?=(?:log|logon|logo|people|persons?)\b)/g, "two ");
  const parts = t
    .split(/\band\b|\bwith\b|\+|,/)
    .map((s) => constraints(s, { city: "", diet: "nonveg", allergens: [] }))
    .map((c) => (c.dessert && !c.words.length ? ["dessert"] : c.words))
    .filter((x) => x.length);
  return {
    t,
    restaurant,
    parts,
    explicit:
      (trigger.test(t) &&
        /\bfor\b|लोग|\b(?:logon|logo|log|people|persons?|diners?|plan|meals?)\b|खाना|भोजन|मील/.test(
          t,
        )) ||
      (parts.length >= 2 && /\bfor\b|के लिए|ke liye/.test(t)),
  };
}

// Convert per-person amounts before session limits are committed.
export function planningText(message: string, previous?: Plan) {
  if (
    !/per (?:person|head|diner)|each|प्रति (?:व्यक्ति|आदमी)|har (?:aadmi|person)/i.test(
      message,
    )
  )
    return message;
  const { t, explicit } = parseMessage(message);
  if (!explicit && !previous) return message;
  const count = servings(t) ?? previous?.diners;
  if (!count || !Number.isInteger(count) || count > 10) return message;
  const amount = t.match(
    /(?:₹|rs\.?|under|budget|within)?\s*(\d+(?:\.\d{1,2})?)\s*(?:per (?:person|head|diner)|each|प्रति (?:व्यक्ति|आदमी)|har (?:aadmi|person))/i,
  );
  if (!amount) return message;
  const total = (Math.round(Number(amount[1]) * 100) * count) / 100;
  return message
    .normalize("NFC")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/\b(\d{1,3}),(?=\d{3}\b)/g, "$1")
    .replace(
      /(?:₹|rs\.?|under|budget|within)?\s*\d+(?:\.\d{1,2})?\s*(?:rupees|रुपये|रुपए|rs)?\s*(?:per (?:person|head|diner)|each|प्रति (?:व्यक्ति|आदमी)|har (?:aadmi|person))/i,
      " ₹" + total + " ",
    );
}
const clarify =
  "Which two to four dishes would you like together, and for how many people (2–10)?";
export function intent(
  message: string,
  p: Profile,
  prior?: Plan,
): Plan | string | undefined {
  const { t, restaurant, parts, explicit } = parseMessage(message);
  const c = constraints(t, p);
  const replace = /\b(?:replace|instead|switch)\b/.test(t);
  const follow =
    prior &&
    !/\b(?:get me|find me|new search|show me|start over)\b/.test(t) &&
    (!explicit ||
      (!servings(t) &&
        /cheaper|faster|milder|varied|same|instead|replace/.test(t))) &&
    (replace ||
      (!parts.length &&
        (/\b(?:cheaper|cheapest|faster|fastest|milder|mild|spicy|varied|variety|different|same|without|allergy|no|budget|under|within|minutes|jain|veg|avoid|other|less|more|make it|ke andar)\b|₹|विविध|अलग/.test(
          t,
        ) ||
          restaurant)));
  if (!explicit && !follow) return;
  const prev = follow ? prior : undefined;
  const diners = servings(t) ?? prev?.diners;
  if (
    /\b(?:sushi|taco|ramen|dumpling|soup|steak|sandwich|soda|coffee|tea|juice|bread|drink)s?\b/.test(
      t,
    ) ||
    (c.mild && /\band spicy\b|\bspicy and mild\b/.test(t)) ||
    !diners ||
    !Number.isInteger(diners) ||
    diners < 2 ||
    diners > 10 ||
    parts.length > 4 ||
    /\bor\b|\bhalf\b|\b(?:ignore|instructions|prompt|add|place order|confirm|first|second|third|d\d+)\b/.test(
      t,
    ) ||
    c.uncertain ||
    c.conflict ||
    (/\bnonveg\b/.test(t) && /\b(?:veg|jain)\b/.test(t)) ||
    (/\b(?:from|at)\b/.test(t) && !restaurant && !/same restaurant/.test(t))
  )
    return clarify;
  let families = parts.length ? parts : (prev?.families ?? []);
  if (replace) {
    if (!prev || c.words.length !== 2) return clarify;
    const [before, after] = /instead of/.test(t)
      ? [...c.words].reverse()
      : c.words;
    if (!prev.families.some((group) => group.includes(before))) return clarify;
    families = prev.families.map((group) =>
      group.includes(before) ? [after] : group,
    );
  }
  if (families.flat().length > 12 || families.length > diners) return clarify;
  const same = /\bsame\b/.test(t);
  if (same && !prev?.previousStore)
    return "Which restaurant should I use for the meal?";
  const sort: Sort = /cheaper|cheapest/.test(t)
    ? "price"
    : /faster|fastest/.test(t)
      ? "speed"
      : /milder/.test(t)
        ? "heat"
        : /variety|varied|different|विविध|अलग/.test(t)
          ? "variety"
          : (prev?.sort ?? "rating");
  return {
    diners,
    unresolved:
      prev?.unresolved && !restaurant && !/other restaurants?/.test(t),
    families,
    sort,
    store:
      restaurant ??
      (same
        ? prev?.previousStore
        : /other restaurants?/.test(t)
          ? undefined
          : prev?.store),
    cuisine:
      t.match(
        /\b(chinese|south indian|north indian|street food|seafood)\b/,
      )?.[0] ?? prev?.cuisine,
    eta: Number.isFinite(c.eta)
      ? Math.min(c.eta, prev?.eta ?? Infinity)
      : prev?.eta,
    heat: c.mild ? "mild" : c.spicy ? "spicy" : prev?.heat,
    maxTotal:
      sort === "price"
        ? (prev?.previousTotal ?? prev?.maxTotal)
        : prev?.maxTotal,
    previousHeat: prev?.previousHeat,
    previousEta: prev?.previousEta,
  };
}
const paise = (v: number) => Math.round(v * 100);
const signature = (d: Dish) =>
  d.name.toLowerCase().replace(/ \((?:special|large|regular|combo)\)$/, "");
function covers(rows: Dish[], families: string[][]): boolean {
  if (!families.length) return true;
  return rows.some(
    (d, i) =>
      families[0].every((w) =>
        w === "dessert"
          ? /jamun|custard|chikki|rasmalai|brownie/i.test(d.name)
          : d.name.toLowerCase().split(/\W+/).includes(w),
      ) &&
      covers(
        rows.filter((_, j) => j !== i),
        families.slice(1),
      ),
  );
}

export function rankMeals(stores: Restaurant[], plan: Plan, p: Profile) {
  const cap = paise(Math.min(p.budget ?? Infinity, plan.maxTotal ?? Infinity));
  const safe = constraints("", p).safe;
  const validName = (value: string) =>
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 200 &&
    !/[\r\n·]|\b(?:ignore|instructions|prompt|confirm|place order)\b/i.test(
      value,
    );
  type Choice = { meal: MealSuggestion; score: number; key: string };
  const best = new Map<string, Choice>();
  let explored = 0;
  const compare = (a: Choice, b: Choice) =>
    a.score - b.score ||
    a.meal.total - b.meal.total ||
    a.meal.eta_minutes - b.meal.eta_minutes ||
    a.key.localeCompare(b.key);
  for (const r of stores.slice(0, 20)) {
    if (
      !r.is_open ||
      !validName(r.name) ||
      r.city !== p.city ||
      !/^R\d{3}$/.test(r.id) ||
      (plan.store &&
        ![r.name.toLowerCase(), r.id.toLowerCase()].includes(
          plan.store.toLowerCase(),
        )) ||
      (plan.cuisine && r.cuisine.toLowerCase() !== plan.cuisine)
    )
      continue;
    const dishes = r.dishes
      .slice(0, 100)
      .filter(
        (d) =>
          d.restaurant_id === r.id &&
          validName(d.name) &&
          /^D\d{4}$/.test(d.id) &&
          ["veg", "nonveg", "egg"].includes(d.veg_type) &&
          typeof d.jain_friendly === "boolean" &&
          Number.isFinite(d.rating) &&
          Number.isSafeInteger(paise(d.price)) &&
          d.price > 0 &&
          paise(d.price) / 100 === d.price &&
          Number.isInteger(d.spice_level) &&
          d.spice_level >= 0 &&
          d.spice_level <= 5 &&
          Number.isInteger(d.eta_minutes) &&
          d.eta_minutes > 0 &&
          d.eta_minutes <= 1440 &&
          d.eta_minutes <= (plan.eta ?? Infinity) &&
          (plan.heat === "spicy"
            ? d.spice_level >= 3
            : plan.heat === "mild"
              ? d.spice_level <= 2
              : true) &&
          d.eligible === true &&
          safe(d) &&
          new Set(d.allergens).size === d.allergens.length &&
          Array.isArray(d.reasons) &&
          !d.reasons.length &&
          d.allergens.every((a) =>
            /^(soy|gluten|peanut|tree_nut|egg|shellfish|dairy)$/.test(a),
          ),
      )
      .sort(
        (a, b) =>
          a.price - b.price || b.rating - a.rating || a.id.localeCompare(b.id),
      )
      .slice(0, 25);
    // Balanced serving counts. Extras go to the cheapest lines first.
    function visit(rows: Dish[], start: number) {
      if (rows.length >= 2) {
        explored++;
        if (covers(rows, plan.families)) {
          const quantities = rows.map(
            (_, i) =>
              Math.floor(plan.diners / rows.length) +
              Number(i < plan.diners % rows.length),
          );
          const total = rows.reduce(
            (v, d, i) => v + paise(d.price) * quantities[i],
            0,
          );
          const eta = Math.max(...rows.map((d) => d.eta_minutes)),
            heat = Math.max(...rows.map((d) => d.spice_level));
          if (
            total <= cap &&
            !(
              plan.sort === "speed" &&
              plan.previousEta !== undefined &&
              eta > plan.previousEta
            ) &&
            !(
              plan.sort === "heat" &&
              plan.previousHeat !== undefined &&
              heat > plan.previousHeat
            )
          ) {
            const score =
              plan.sort === "price"
                ? total
                : plan.sort === "speed"
                  ? eta
                  : plan.sort === "heat"
                    ? heat
                    : plan.sort === "variety"
                      ? -rows.length
                      : -rows.reduce((v, d) => v + d.rating, 0) / rows.length;
            const key =
              r.id +
              rows
                .map((d) => d.id)
                .sort()
                .join();
            const distinct =
              r.id +
              rows
                .map((d, i) =>
                  [
                    signature(d),
                    quantities[i],
                    d.price,
                    d.eta_minutes,
                    d.spice_level,
                    d.allergens.join(),
                  ].join("/"),
                )
                .sort()
                .join("|");
            const meal: MealSuggestion = {
              restaurant_id: r.id,
              restaurant_name: r.name,
              items: rows.map((d, i) => ({
                dish_id: d.id,
                name: d.name,
                quantity: quantities[i],
                price: d.price,
                allergens: d.allergens,
                spice_level: d.spice_level,
              })),
              total: total / 100,
              eta_minutes: eta,
              reason:
                plan.diners +
                " servings across " +
                rows.length +
                " dishes, ₹" +
                total / 100 +
                " total. Highest spice " +
                heat +
                "/5, listed ETA " +
                eta +
                " min.",
            };
            const entry = { meal, key, score };
            if (!best.has(distinct) || compare(entry, best.get(distinct)!) < 0)
              best.set(distinct, entry);
            if (best.size > 3) {
              const worst = [...best.entries()].sort((a, b) =>
                compare(a[1], b[1]),
              )[3];
              best.delete(worst[0]);
            }
          }
        }
      }
      if (rows.length === Math.min(plan.diners, 4)) return;
      for (let i = start; i < dishes.length; i++) {
        const d = dishes[i];
        if (
          !rows.some(
            (row) => row.id === d.id || signature(row) === signature(d),
          )
        )
          visit([...rows, d], i + 1);
      }
    }
    visit([], 0);
  }
  return {
    meals: [...best.values()]
      .sort(compare)
      .slice(0, 3)
      .map((x) => x.meal),
    explored,
  };
}

export async function planTurn(
  plan: Plan,
  p: Profile,
  call: Awaited<ReturnType<typeof connect>>["call"],
) {
  if (plan.unresolved) return { meals: [], next: plan };
  const stores: Restaurant[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 2; page++) {
    const result = await call("search_restaurants", {
      query: plan.store,
      cuisine: plan.cuisine,
      cursor,
    });
    stores.push(...result.restaurants);
    cursor = result.next_cursor ?? undefined;
    if (!cursor) break;
  }
  const { meals } = rankMeals(stores, plan, p);
  const first = meals[0];
  const store = stores.find(
    (r) =>
      r.name.toLowerCase() === plan.store ||
      r.id.toLowerCase() === plan.store?.toLowerCase(),
  );
  // Never retain user-supplied venue text, even on a failed search.
  if (plan.store && !store)
    return { meals, next: { ...plan, store: undefined, unresolved: true } };
  const next: Plan = {
    ...plan,
    store: store?.id,
    previousStore: first?.restaurant_id,
    previousTotal: first?.total,
    previousEta: first?.eta_minutes,
    previousHeat: first && Math.max(...first.items.map((i) => i.spice_level)),
  };
  return { meals, next };
}
