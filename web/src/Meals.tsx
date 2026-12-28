import { z } from "zod";
import type {
  Cart,
  Events,
  MealSuggestion,
  SearchContext,
  AddMeal,
} from "../../shared/contracts/index.js";
import { room } from "./Discovery.js";

export type Plans = Events["meal_suggestions"];
const text = z.string().trim().min(1).max(300);
const money = z.number().positive().max(10000000).multipleOf(0.01);
const paise = (price: number) => Math.round(price * 100);
const allergen = z.enum([
  "egg",
  "peanut",
  "tree_nut",
  "soy",
  "dairy",
  "gluten",
  "shellfish",
]);
const line = z.strictObject({
  dish_id: z.string().regex(/^D\d{4}$/),
  name: text,
  quantity: z.int().min(1).max(99),
  price: money,
  allergens: z
    .array(allergen)
    .max(7)
    .refine((a) => new Set(a).size === a.length),
  spice_level: z.int().min(0).max(5),
});
const option = z
  .strictObject({
    restaurant_id: z.string().regex(/^R\d{3}$/),
    restaurant_name: text,
    items: z.array(line).min(2).max(4),
    total: money,
    eta_minutes: z.int().positive().max(1440),
    reason: text,
  })
  .refine(
    (m) =>
      new Set(m.items.map((i) => i.dish_id)).size === m.items.length &&
      m.items.reduce((sum, i) => sum + paise(i.price) * i.quantity, 0) ===
        paise(m.total),
  );

export function parsePlans(data: unknown): Plans | null {
  const parsed = z
    .strictObject({
      cart_revision: z.int().nonnegative(),
      meals: z.array(option).min(1).max(3),
    })
    .safeParse(data);
  if (!parsed.success) return null;
  const seen = new Set<string>(),
    names = new Map<string, string>(),
    facts = new Map<string, string>();
  for (const m of parsed.data.meals) {
    const key = m.items
      .map((i) => i.dish_id + "x" + i.quantity)
      .sort()
      .join(",");
    if (
      seen.has(key) ||
      (names.has(m.restaurant_id) &&
        names.get(m.restaurant_id) !== m.restaurant_name)
    )
      return null;
    names.set(m.restaurant_id, m.restaurant_name);
    seen.add(key);
    for (const item of m.items) {
      const fingerprint = JSON.stringify([
        m.restaurant_id,
        item.name,
        item.price,
        item.spice_level,
        [...item.allergens].sort(),
      ]);
      if (facts.has(item.dish_id) && facts.get(item.dish_id) !== fingerprint)
        return null;
      facts.set(item.dish_id, fingerprint);
    }
  }
  return parsed.data;
}
export function compatible(plans: Plans, c: Cart, context: SearchContext) {
  const { effective: e } = context;
  return (
    c.items.length === 0 &&
    c.total === 0 &&
    c.restaurant_id === null &&
    c.revision === plans.cart_revision &&
    c.revision === context.cart_revision &&
    plans.meals.every(
      (m) =>
        (e.budget == null || paise(m.total) <= paise(e.budget)) &&
        m.items.every((i) =>
          i.allergens.every((a) => !e.allergens.includes(a)),
        ),
    )
  );
}
export function mealEdit(m: MealSuggestion, revision: number): AddMeal {
  return {
    restaurant_id: m.restaurant_id,
    expected_revision: revision,
    request_id: crypto.randomUUID(),
    items: m.items.map(({ dish_id, price, quantity }) => ({
      dish_id,
      price,
      quantity,
    })),
  };
}
export function MealPrompts({ draft }: { draft: (s: string) => void }) {
  return (
    <>
      <p>
        Tell Genie how many people are eating, which dishes you want and the
        total budget for the whole cart. A serving is one menu portion. Portion
        sizes vary.
      </p>
      <p>Choose a draft, edit it and send when ready.</p>
      <div className="mealPrompts">
        {[
          [
            "English",
            "Plan a meal for two with rice and noodles at Royal Co 19 under ₹600",
          ],
          ["हिन्दी", "दो लोगों के लिए चावल और नूडल्स का खाना ₹600 के अंदर"],
          [
            "Hinglish",
            "Do logon ke liye rice aur noodles ka meal ₹600 ke andar",
          ],
        ].map(([lang, s]) => (
          <button key={lang} className="outline" onClick={() => draft(s)}>
            <b>{lang}</b>
            <span>{s}</span>
          </button>
        ))}
      </div>
    </>
  );
}
export function Meals({
  plans,
  budget,
  add,
  draft,
  compare,
}: {
  plans: Plans;
  budget?: number | null;
  add: (meal: MealSuggestion) => void;
  draft: (message: string) => void;
  compare?: () => void;
}) {
  return (
    <section aria-label="Meal options" className="mealBlock">
      {compare && plans.meals.length > 1 && (
        <button aria-haspopup="dialog" className="outline" onClick={compare}>
          Compare meals
        </button>
      )}
      <p>
        Listed allergens only. Missing details do not establish safety. Check
        with the restaurant. Serving sizes vary.
      </p>
      <div className="mealGrid">
        {plans.meals.map((meal, i) => (
          <article key={i} className="mealOption">
            <b className="eyebrow">
              Meal {i + 1} · {meal.restaurant_id}
            </b>
            <h3>{meal.restaurant_name}</h3>
            <p>{meal.reason}</p>
            <strong>
              {meal.items.reduce((n, item) => n + item.quantity, 0)} servings ·{" "}
              {meal.eta_minutes} min
            </strong>
            {meal.items.map((item) => (
              <div key={item.dish_id}>
                <b>{item.name}</b> · {item.dish_id}
                <br />
                {item.quantity} × ₹{item.price} each = ₹
                {(paise(item.price) * item.quantity) / 100}
                <br />
                <small>
                  Heat {item.spice_level}/5 · Allergens:{" "}
                  {item.allergens.join(", ") || "none listed"}
                </small>
              </div>
            ))}
            <footer>
              <b>₹{meal.total} total</b> · {room(budget, meal.total)}
              <button
                className="primary wide"
                onKeyDown={(e) => {
                  if (e.repeat) e.preventDefault();
                }}
                onClick={() => add(meal)}
              >
                Add meal {i + 1}
              </button>
            </footer>
          </article>
        ))}
      </div>
      <p>
        Adding changes your basket only. Review separately before placing an
        order.
      </p>
      <b>Draft a refinement</b>
      <div className="mealRefine">
        {["Cheaper", "Faster", "Milder"].map((s) => (
          <button
            className="outline"
            key={s}
            onClick={() => draft(s.toLowerCase())}
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
