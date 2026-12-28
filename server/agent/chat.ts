import { authenticate, failure } from "../auth/index.js";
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
interface State {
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
    delete s.focus;
    delete s.options;

    emit("order_updated", result);
    return;
  }
  const t = body.message.toLowerCase().replace(/[.!?]+$/, "");
  delete s.pending;
  if (t === "reset search") {
    delete s.options;
    delete s.focus;
    return say(
      "Temporary filters cleared. Your profile and cart are unchanged.",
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
  if (s.revision !== cart.revision) {
    delete s.focus;
    delete s.options;
    s.revision = cart.revision;
  }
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
  const opts = (s.options ?? []).filter(constraints("", p).safe);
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
  if (/^(make it two|do kar do|double it|remove the expensive one)/.test(t)) {
    const expensive = t.startsWith("remove");
    const lines = cart.items.filter((i) =>
      expensive
        ? i.price === Math.max(...cart.items.map((x) => x.price))
        : i.dish_id === s.focus || cart.items.length === 1,
    );
    if (lines.length !== 1) return say("Which dish should I change?");
    const line = lines[0],
      q = expensive ? 0 : t.startsWith("double") ? 2 * line.quantity : 2;
    const budget = p.budget ?? Infinity;
    if (cart.total + (q - line.quantity) * line.price > budget) {
      say(
        "Over budget. Cart unchanged. Choose a cheaper replacement explicitly.",
      );
      return list(opts.filter((d) => d.price * q <= budget));
    }
    return change(line.dish_id, q);
  }
  if (/^(add|switch|replace)\b/.test(t)) {
    const swap = !t.startsWith("add");
    const c = constraints(t, p);
    // A malformed or unknown ID must never fall back to a name match.
    const clarify = () => say("Which exact dish ID should I use?");
    const ids = t.match(/\bd\d\w*/g) ?? [];
    if (
      ids.length > 1 ||
      /\b(?:not|or|instead of|except|maybe|unless|if|but|don't)\b/.test(t)
    )
      return clarify();
    const options = ids.length
      ? opts.filter((d) => ids[0] === d.id.toLowerCase())
      : opts.filter((d) =>
          /milder/.test(t)
            ? d.spice_level === Math.min(...opts.map((x) => x.spice_level))
            : c.words.length && c.matches(d),
        );
    if (options.length !== 1 || (swap && !s.focus)) return clarify();
    const d = options[0];
    if (!c.safe(d)) return say("That edit conflicts with your constraints.");
    const budget = p.budget ?? Infinity;
    if (
      cart.total +
        d.price * c.qty -
        cart.items
          .filter((i) => i.dish_id === (swap ? s.focus : d.id))
          .reduce((n, i) => n + i.quantity * i.price, 0) >
      budget
    )
      return say("Over budget. Cart unchanged.");
    return change(d.id, c.qty, swap ? s.focus : undefined);
  }
  const c = constraints(t, p);
  if (
    (c.words.includes("egg") && c.avoid.has("egg")) ||
    (/prawn/.test(t) && c.avoid.has("shellfish")) ||
    (c.words.some((w) => ["egg", "chicken", "prawn"].includes(w)) &&
      c.diet !== "nonveg")
  )
    return say(
      "That conflicts with your dietary or allergy settings. Would you like an alternative with the same restrictions?",
    );
  const light = /\blight\b/.test(t);
  const matches = (d: Dish) => c.matches(d) && (!light || d.spice_level <= 2);
  const cuisine = t.match(
    /\b(chinese|north indian|south indian|street food|seafood)\b/,
  )?.[1];
  const restaurant =
    t.match(
      /\b(?:from|at) ([^,]+?)(?=,| (?:within|under|without|below|excluding|avoid|no|budget)\b|$)/,
    )?.[1] ?? t.match(/\br[0-9]{3}\b/)?.[0];
  const modelQuery =
    restaurant || cuisine || light || c.dessert || c.words.length
      ? undefined
      : await suggest(t);
  if (modelQuery) markModel();
  if (c.qty < 1 || c.qty > 99 || c.budget < c.qty)
    return say(
      "No verified match within that budget or quantity. Try another amount or say “reset search”.",
    );
  const filters = {
    diet: c.diet as Profile["diet"],
    allergens: [...c.avoid],
    max_eta: isFinite(c.eta) ? c.eta : undefined,
    max_price: isFinite(c.budget) ? Math.floor(c.budget / c.qty) : undefined,
    query: restaurant ?? c.words[0] ?? modelQuery,
    cuisine,
  };
  let cursor: string | undefined;
  let blocker: string | undefined;
  const found: Dish[] = [];
  for (let page = 0; page < 5; page++) {
    const result = await call("search_restaurants", { ...filters, cursor });
    blocker = result.blocking_allergen;
    for (const r of result.restaurants) {
      if (
        !r.is_open ||
        (restaurant &&
          r.name.toLowerCase() !== restaurant &&
          r.id.toLowerCase() !== restaurant)
      )
        continue;
      found.push(...r.dishes.filter(matches));
    }
    cursor = result.next_cursor ?? undefined;
    if (!cursor) break;
  }

  s.options = found
    .sort(
      (a, b) =>
        (/cheaper|cheapest/.test(t) ? a.price - b.price : 0) ||
        (/fastest|quickest/.test(t) ? a.eta_minutes - b.eta_minutes : 0) ||
        b.rating - a.rating ||
        a.price - b.price,
    )
    .slice(0, 6);
  if (light)
    say(
      "Does light mean less spicy or a smaller meal? I checked spice levels up to 2/5. Portion sizes are unverified.\n",
    );
  const preferences = [
    c.diet === "nonveg" ? "" : c.diet,
    ...(c.avoid.size ? ["excluding " + [...c.avoid].join(", ")] : []),
  ].filter(Boolean);
  if (!s.options.length) {
    const reason =
      blocker && c.avoid.has(blocker)
        ? " The available selection conflicts with your " +
          blocker +
          " exclusion."
        : "";
    say(
      "No verified match" +
        (c.dessert ? " for dessert" : "") +
        " in " +
        p.city +
        (restaurant ? " at the requested restaurant" : "") +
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
    // Offer a different store or cuisine only as a question. Keep every
    // explicit dish, dietary, quantity, time and price limit in force.
    if ((restaurant || cuisine || modelQuery) && !cart.items.length) {
      const alternatives = await call("search_restaurants", {
        ...filters,
        query: c.words[0],
        cuisine: restaurant ? cuisine : undefined,
      });
      for (const store of alternatives.restaurants) {
        if (!store.is_open || store.city !== p.city) continue;
        const dish = store.dishes.find(matches);
        if (dish)
          return say(
            " Would you consider " +
              dish.name +
              " from " +
              store.name +
              " instead (₹" +
              dish.price * c.qty +
              " for " +
              c.qty +
              ", " +
              dish.eta_minutes +
              " min, allergens: " +
              (dish.allergens.join(", ") || "none listed") +
              ")? Ask for the menu at " +
              store.name +
              ".",
          );
      }
    }
    if (c.qty > 1 && Number.isFinite(c.budget))
      return say(
        " Would you like fewer servings or a different dish within the same budget?",
      );
    return say(
      " Would you like to try another dish with the same restrictions?",
    );
  }
  list(s.options);
  say(
    "\n" +
      [
        ...preferences,
        Number.isFinite(c.budget) ? "up to ₹" + c.budget : "",
      ]
        .filter(Boolean)
        .join(" · "),
  );
  say(
    "\nChoose a dish using Add and its ID. Say “reset search” to clear temporary filters. Quantity requested: " +
      c.qty +
      ".",
  );
}
