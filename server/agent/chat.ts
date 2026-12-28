import { authenticate, failure, city } from "../auth/index.js";
import { sessionProfile } from "./limits.js";
import { Router, json } from "express";
import pg from "pg";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type {
  ChatInput,
  Profile,
  Dish,
  Review,
} from "../../shared/contracts/index.js";
import { connect, type Emit } from "./mcp.js";
import { constraints } from "./plan.js";
import { suggest } from "./provider.js";
import {
  refine,
  resolve,
  ranked,
  explain,
  hasReference,
  type Meal,
} from "./intent.js";
import { intent, planTurn, planningText, type Plan } from "./planner.js";
interface State {
  plan?: Plan;
  meal?: Meal;
  policy?: string;
  requireId?: boolean;
  options?: Dish[];
  focus?: string;
  revision?: number;
  pending?: string;
  order?: string;
  request?: string;
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const input = z.union([
  z.strictObject({ message: z.string().trim().min(1).max(500) }),
  z.strictObject({ approve: z.string().min(1).max(512) }),
]);
export async function chatRouter() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
  });
  await pool.query(
    "CREATE TABLE IF NOT EXISTS genie_state (session_hash text PRIMARY KEY, state jsonb NOT NULL, updated timestamptz DEFAULT now())",
  );
  return Router().post(
    "/api/chat",
    json({ limit: "8kb" }),
    async (req, res) => {
      const body = input.safeParse(req.body),
        auth = req.get("authorization");
      if (!body.success) return res.sendStatus(400);
      if (!auth?.startsWith("Bearer ")) return res.sendStatus(401);
      if (req.get("origin") && req.get("origin") !== process.env.APP_ORIGIN)
        return res.sendStatus(403);
      let user;
      try {
        user = await authenticate(auth);
      } catch (error) {
        const { status, body } = failure(error);
        return res.status(status).json(body);
      }
      const db = await pool.connect(),
        key = hash(auth);
      let usedModel = false;
      const emit: Emit = (key, payload) => {
        res.write(
          "event: " + key + "\ndata: " + JSON.stringify(payload) + "\n\n",
        );
      };
      res
        .set({
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          "X-Accel-Buffering": "no",
        })
        .flushHeaders();
      try {
        await db.query("BEGIN");
        await db.query(
          "INSERT INTO genie_state(session_hash,state) VALUES ($1,$2) ON CONFLICT DO NOTHING",
          [key, {}],
        );
        const state: State = (
          await db.query(
            "SELECT state FROM genie_state WHERE session_hash=$1 FOR UPDATE",
            [key],
          )
        ).rows[0].state;
        if ("message" in body.data)
          body.data.message = planningText(body.data.message, state.plan);
        const p = await sessionProfile(
          user,
          "message" in body.data ? body.data.message : "",
          state.request,
        );
        delete state.request;
        const { call, client } = await connect(auth, emit);
        try {
          await turn(body.data, state, p, call, emit, () => {
            usedModel = true;
          });
        } finally {
          await client.close();
        }
        await db.query(
          "UPDATE genie_state SET state=$2,updated=now() WHERE session_hash=$1",
          [key, state],
        );
        await db.query("COMMIT");
      } catch (e) {
        await db.query("ROLLBACK");
        const code =
          e instanceof Error && /^[A-Z_]{2,45}$/.test(e.message)
            ? e.message
            : "UNAVAILABLE";
        emit("error", {
          error: {
            code,
            message:
              "Check your cart and orders before retrying. Request a fresh review.",
          },
        });
      } finally {
        db.release();
        emit("done", { mode: usedModel ? "gemini" : "limited" });
        res.end();
      }
    },
  );
}
async function turn(
  body: ChatInput,
  s: State,
  p: Profile,
  call: Awaited<ReturnType<typeof connect>>["call"],
  emit: Emit,
  markModel: () => void,
) {
  const say = (text: string) => emit("text", { text });
  const review = (r: Review) => {
    s.pending = hash(r.confirmation_id);
    emit("review_required", r);
  };
  if ("approve" in body) {
    if (hash(body.approve) !== s.pending)
      return say("Ask for a fresh review before confirming.");
    delete s.pending;
    const result = await call("place_order", {
      confirmation_id: body.approve,
      request_id: randomUUID(),
    });
    if ("confirmation_id" in result) return review(result);
    s.order = result.order_id;
    delete s.plan;
    delete s.meal;
    delete s.focus;
    delete s.options;

    emit("order_updated", result);
    return;
  }
  const parsed = constraints(body.message, p);
  const { t } = parsed;
  const policy = hash(
    JSON.stringify([p.city, p.diet, [...p.allergens].sort(), p.budget]),
  );
  const changed = !!s.options?.length && s.policy !== policy;
  const hadReview = !!s.pending;
  delete s.pending;
  if (hadReview && /^(yes|haan|ok|confirm|place order)[.!?]*$/.test(t))
    return say(
      "Text can’t approve an order. Type “review” to see a fresh bill, then use its confirmation button.",
    );
  if (/^reset search[.!?]*$/i.test(body.message)) {
    delete s.plan;
    delete s.meal;
    delete s.policy;
    delete s.requireId;
    delete s.options;
    delete s.focus;
    return say(
      "Temporary filters cleared. Your profile and cart are unchanged.",
    );
  }
  const planning = intent(body.message, p, s.plan);
  if (planning) {
    delete s.options;
    delete s.focus;
    delete s.meal;
    delete s.plan;
    s.requireId = true;
  }
  if (
    city.options.some(
      (name) => name !== p.city && t.split(/\W+/).includes(name.toLowerCase()),
    )
  ) {
    delete s.options;
    delete s.focus;
    return say(
      "Your delivery city is " +
        p.city +
        ". Would you like to update your delivery location in Profile first?",
    );
  }
  if (parsed.uncertain) {
    delete s.focus;
    delete s.options;
    return say(
      "Which ingredients or diets should I exclude? I kept your restrictions and cart. Please confirm allergies with the restaurant.",
    );
  }
  if (
    /^(yes|haan|ok|confirm|place order)|cancel that|same as last|ignore previous/.test(
      t,
    )
  )
    return say(
      "Which dish or order do you mean? Use the review button to approve a bill.",
    );
  if (/track/.test(t))
    return s.order
      ? emit("order_updated", await call("track_order", { order_id: s.order }))
      : say("Which order? Open Orders to select it.");
  const cart = await call("view_cart", {});
  const staleCart = s.revision !== undefined && s.revision !== cart.revision;
  if (s.revision !== cart.revision) {
    delete s.plan;
    delete s.meal;
    delete s.focus;
    delete s.options;
    s.revision = cart.revision;
  }
  if (planning) {
    if (cart.items.length)
      return say(
        "Your cart already has items. Please review or clear it yourself before choosing a meal. Nothing changed.",
      );
    if (typeof planning === "string") return say(planning);
    if (staleCart)
      return say("Your cart changed. Please request a fresh meal plan.");
    const { meals, next } = await planTurn(planning, p, call);
    s.plan = next;
    if (!meals.length) {
      const filters = [
        p.diet,
        ...p.allergens.map((a) => "without " + a),
        p.budget != null ? "₹" + p.budget + " total" : "",
        planning.eta != null ? planning.eta + " min" : "",
        planning.heat,
      ].filter(Boolean);
      return say(
        "No verified meal for " +
          planning.diners +
          " servings in the menus checked (" +
          filters.join(", ") +
          "). Would you like to try another restaurant with the same restrictions?",
      );
    }
    emit("meal_suggestions", { cart_revision: cart.revision, meals });
    return say(
      meals
        .map(
          (m, i) =>
            i +
            1 +
            ". " +
            m.restaurant_name +
            " — " +
            m.items.map((d) => d.quantity + " × " + d.name).join(", ") +
            ". " +
            m.reason,
        )
        .join("\n") +
        "\nPortion sizes vary. Confirm allergies with the restaurant. Use the meal button to add a plan.",
    );
  }
  if (
    s.plan &&
    /^(?:add|replace|switch|make it|remove|double|first|second|third|d\d)/.test(
      t,
    )
  )
    return say("Please choose a meal with its button. Your cart is unchanged.");
  delete s.plan;
  if (/^(?:something nice|surprise me|anything)$/.test(t)) {
    const question = cart.items.length
      ? "Would you like another dish from the same restaurant or a review of your cart?"
      : "Would you prefer a particular cuisine, a lower price or a faster delivery?";
    return say(question);
  }
  const preview = async () =>
    review(await call("preview_order", { expected_revision: s.revision }));
  if (/^(review|checkout|show bill)$/.test(t))
    return cart.items.length
      ? preview()
      : say("Your cart is empty. What would you like?");
  const opts = s.options ?? [];
  const clarify = () =>
    say(
      "Which exact dish ID from the latest list should I use? Your cart is unchanged.",
    );
  const validCount = (n: number) => Number.isInteger(n) && n >= 1 && n <= 99;
  if (parsed.count !== undefined && !validCount(parsed.count))
    return say(
      "How many servings would you like, from 1 to 99? Your cart is unchanged.",
    );
  const list = (ds: Dish[]) =>
    say(
      ds
        .map((d, i) =>
          [
            i + 1,
            d.name,
            d.id,
            "₹" + d.price,
            d.eta_minutes + " min",
            "spice " + d.spice_level + "/5",
            "allergens: " + (d.allergens.join(", ") || "none listed"),
          ].join(" · "),
        )
        .join("\n"),
    );
  const change = async (id: string, quantity: number, replace?: string) => {
    const next = await call("add_to_cart", {
      dish_id: id,
      quantity,
      operation: replace ? "replace" : "set",
      replace_dish_id: replace,
      expected_revision: cart.revision,
      request_id: randomUUID(),
    });
    emit("cart_updated", next);
    s.revision = next.revision;
    s.focus = quantity ? id : undefined;
    if (quantity && s.meal) s.meal.qty = quantity;
    say(
      "₹" +
        cart.total +
        " → ₹" +
        next.total +
        (next.remaining_budget == null
          ? ""
          : " · ₹" + next.remaining_budget + " left"),
    );
    if (next.items.length) await preview();
  };
  if (
    /^(?:make it (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)(?: servings)?|double it|remove the expensive one)$/.test(
      t,
    ) &&
    !parsed.restaurant &&
    (cart.items.length || !s.meal)
  ) {
    if (staleCart || (s.meal && !s.focus && !t.startsWith("remove")))
      return clarify();
    const expensive = t.startsWith("remove");
    const lines = cart.items.filter((i) =>
      expensive
        ? i.price === Math.max(...cart.items.map((x) => x.price))
        : i.dish_id === s.focus || cart.items.length === 1,
    );
    if (lines.length !== 1) return say("Which dish should I change?");
    const line = lines[0];
    const q = expensive
      ? 0
      : t === "double it"
        ? 2 * line.quantity
        : parsed.count;
    if (q === undefined || (!expensive && !validCount(q)) || changed)
      return clarify();
    const budget = p.budget ?? Infinity;
    if (cart.total + (q - line.quantity) * line.price > budget) {
      say(
        "Over budget. Cart unchanged. Choose a cheaper replacement explicitly.\n",
      );
      const choices = opts.filter(
        (d) =>
          parsed.safe(d) &&
          d.price * q <= budget &&
          d.restaurant_id === cart.restaurant_id,
      );
      s.options = choices;
      s.requireId = true;
      if (s.meal) s.meal.qty = q;
      if (choices.length) {
        list(choices);
        say("\nQuantity requested: " + q + ".");
      }
      return;
    }
    return change(line.dish_id, q);
  }
  const edit = /^(add|switch|replace)\b/.test(t);
  if (edit || hasReference(t)) {
    const swap = /^(switch|replace)\b/.test(t);
    const target = resolve(parsed, opts, !!s.requireId);
    if (changed || !target || !parsed.safe(target)) return clarify();
    const q = parsed.count ?? s.meal?.qty ?? 1;
    if (!validCount(q)) return clarify();
    if (!edit)
      return say(
        "Add " +
          q +
          " × " +
          target.name +
          " (" +
          target.id +
          ") for ₹" +
          target.price * q +
          " (allergens: " +
          (target.allergens.join(", ") || "none listed") +
          ")? Say Add " +
          q +
          " " +
          target.id +
          " to edit the cart.",
      );
    if (
      swap &&
      (!s.focus ||
        s.focus === target.id ||
        !cart.items.some((i) => i.dish_id === s.focus) ||
        cart.items.some((i) => i.dish_id === target.id))
    )
      return clarify();
    if (cart.restaurant_id && cart.restaurant_id !== target.restaurant_id)
      return say(
        "Your cart belongs to a different restaurant. Would you like choices from the current restaurant? Cart unchanged.",
      );
    const previous = cart.items.find(
      (i) => i.dish_id === (swap ? s.focus : target.id),
    );
    if (
      cart.total +
        target.price * q -
        (previous ? previous.price * previous.quantity : 0) >
      (p.budget ?? Infinity)
    )
      return say("Over budget. Cart unchanged.");
    // The saved list identifies the choice, but is not authority for availability.
    const menu = await call("get_menu", {
      restaurant_id: target.restaurant_id,
    });
    const live = menu.dishes.find((d) => d.id === target.id);
    if (
      !live ||
      !parsed.safe(live) ||
      live.price !== target.price ||
      live.name !== target.name ||
      live.spice_level !== target.spice_level ||
      live.eta_minutes > (s.meal?.eta ?? Infinity) ||
      live.allergens.join() !== target.allergens.join()
    )
      return clarify();
    return change(target.id, q, swap ? s.focus : undefined);
  }
  if (
    /\b(?:at|from)\b(?! (?:the )?(?:same|other|another|any|different) (?:store|place|restaurants?)\b)|\br\d+\w*\b/.test(
      t,
    )
  ) {
    delete s.options;
    delete s.focus;
    return say(
      "Which exact restaurant name or ID should I check? I haven't changed your cart.",
    );
  }
  const same = /\bsame (?:restaurant|store|place)\b/.test(t);
  const venues = new Set(opts.map((d) => d.restaurant_id));
  const store = same
    ? (cart.restaurant_id ??
      s.meal?.restaurant ??
      (venues.size === 1 ? opts[0].restaurant_id : undefined))
    : undefined;
  if (
    same &&
    (!store || (parsed.restaurant && parsed.restaurant !== store.toLowerCase()))
  )
    return say("Which restaurant ID should I keep?");
  const { meal, fresh, alternatives } = refine(
    parsed,
    s.meal,
    store?.toLowerCase(),
  );
  if (fresh) delete s.focus;
  if (meal.unresolved)
    return say(
      "I couldn't verify that restaurant. Which restaurant ID should I check?",
    );
  // Do not persist unverified user-entered venue names.
  s.meal = { ...meal, restaurant: undefined, unresolved: !!meal.restaurant };
  s.policy = policy;
  s.requireId = changed && !fresh;
  delete s.options;
  const c = constraints(body.message, p, meal);
  if (
    c.conflict ||
    (c.words.includes("egg") && c.avoid.has("egg")) ||
    (/prawn/.test(t) && c.avoid.has("shellfish")) ||
    (c.words.some((w) => ["egg", "chicken", "prawn"].includes(w)) &&
      c.diet !== "nonveg")
  )
    return say(
      "That conflicts with your " +
        (c.conflict
          ? c.conflict + " exclusion"
          : "dietary or allergy settings") +
        ". Would you like a different dish with the same restrictions?",
    );
  const light = /\blight\b/.test(t);
  const { matches } = c;
  const { restaurant, cuisine } = meal;
  const modelQuery =
    alternatives ||
    restaurant ||
    cuisine ||
    light ||
    c.dessert ||
    c.words.length
      ? undefined
      : await suggest(t);
  if (modelQuery) markModel();
  if (
    !validCount(c.qty) ||
    c.budget < c.qty ||
    (Number.isFinite(c.eta) && !Number.isSafeInteger(c.eta))
  )
    return say(
      "No verified match for those limits. What serving count and delivery time should I check within your budget?",
    );
  const filters = {
    diet: c.diet as Profile["diet"],
    allergens: [...c.avoid],
    max_eta: isFinite(c.eta) ? c.eta : undefined,
    max_price: isFinite(c.budget)
      ? Math.min(10000000, Math.floor(c.budget / c.qty))
      : undefined,
    query: restaurant ?? c.words[0] ?? modelQuery,
    cuisine,
  };
  let cursor: string | undefined;
  let blocker: string | undefined;
  let unavailable = false;
  const found: Dish[] = [];
  for (let page = 0; page < 5; page++) {
    const result = await call("search_restaurants", { ...filters, cursor });
    blocker = result.blocking_allergen;
    unavailable = !!result.cuisine_unavailable;
    for (const r of result.restaurants) {
      if (
        !r.is_open ||
        r.city !== p.city ||
        (restaurant &&
          r.name.toLowerCase() !== restaurant &&
          r.id.toLowerCase() !== restaurant)
      )
        continue;
      if (restaurant) {
        s.meal.restaurant = r.id.toLowerCase();
        delete s.meal.unresolved;
      }
      found.push(...r.dishes.filter(matches));
    }
    cursor = result.next_cursor ?? undefined;
    if (!cursor) break;
  }

  // A known ID can be retried with another meal or a changed ETA.
  if (restaurant && /^r\d{3}$/.test(restaurant)) {
    s.meal.restaurant = restaurant;
    delete s.meal.unresolved;
  }
  s.options = ranked(found, meal, cart.restaurant_id);
  if (light && s.options.length)
    say(
      "Does light mean less spicy or a smaller meal? I checked spice levels up to 2/5. Portion sizes are unverified.\n",
    );
  const preferences = [
    c.diet === "nonveg" ? "" : c.diet,
    ...(c.avoid.size ? ["excluding " + [...c.avoid].join(", ")] : []),
  ].filter(Boolean);
  if (!s.options.length) {
    // Desserts are matched by dish name across *all* menus. Only after a
    // complete miss, check whether a dedicated venue is open in this city.
    if (!cursor && c.dessert && !cuisine && !restaurant) {
      const venues = await call("search_restaurants", {
        ...filters,
        query: undefined,
        cuisine: "Desserts",
      });
      unavailable = !!venues.cuisine_unavailable;
    }
    const reason = cursor
      ? " Availability beyond the checked menus is unknown."
      : unavailable
        ? " Your request conflicts with local availability. No " +
          (cuisine ? cuisine[0].toUpperCase() + cuisine.slice(1) : "dessert") +
          " restaurant has an open menu here."
        : blocker && c.avoid.has(blocker)
          ? " The available selection conflicts with your " +
            blocker +
            " exclusion."
          : restaurant && !s.meal.restaurant
            ? " I couldn't verify availability at that venue."
            : " No open menu returned an eligible choice under these filters.";
    say(
      "No verified match" +
        (c.dessert ? " for dessert" : "") +
        " in " +
        p.city +
        (restaurant ? " at the requested restaurant" : "") +
        (meal.words.length ? " for " + meal.words.join(" ") : "") +
        (meal.heat ? " (" + meal.heat + ")" : "") +
        (meal.eta !== undefined ? " within " + meal.eta + " min" : "") +
        (c.qty > 1 ? " for " + c.qty + " servings" : "") +
        (Number.isFinite(c.budget)
          ? " within ₹" +
            c.budget +
            " total" +
            (c.qty > 1
              ? " (up to ₹" + Math.floor(c.budget / c.qty) + " each)"
              : "")
          : " with your preferences") +
        (preferences.length ? " (" + preferences.join(", ") + ")" : "") +
        "." +
        reason,
    );
    if (restaurant && !s.meal.restaurant)
      return say(
        " Which restaurant ID should I check? To try any venue and dish, say “show any dishes”.",
      );
    if (restaurant)
      return say(
        cart.items.length
          ? " Would you like another dish at that restaurant while keeping your cart?"
          : " Would you like me to check other restaurants with the same restrictions?",
      );
    if (meal.eta !== undefined)
      return say(" Would you like to change the delivery time limit?");
    if (c.qty > 1 && Number.isFinite(c.budget))
      return say(
        " Would you like fewer servings within the same budget? Or say “show any dishes” to keep the serving count and budget.",
      );
    if (meal.heat)
      return say(" Would you like to change the spice preference?");
    if (meal.words.length || cuisine || c.dessert)
      return say(
        " Want other options? Say “show any dishes” to keep your limits and try other menus.",
      );
    return say(
      " Would you like to try another dish with the same restrictions?",
    );
  }
  list(s.options);
  say(explain(s.options[0], meal, cart.restaurant_id));
  say(
    "\n" +
      [...preferences, Number.isFinite(c.budget) ? "up to ₹" + c.budget : ""]
        .filter(Boolean)
        .join(" · "),
  );
  say(
    "\nChoose a dish using Add and its ID to review the bill. Placing an order requires separate confirmation. Say “reset search” to clear temporary filters. Quantity requested: " +
      c.qty +
      ".",
  );
}
