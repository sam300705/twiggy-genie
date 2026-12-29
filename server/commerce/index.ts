import { applyLimits, searchContext } from "./limits.js";
import type { PoolClient } from "pg";
import type {
  Address,
  AddMeal,
  Cart,
  Edit,
  Order,
  Profile,
  Tools,
} from "../../shared/contracts/index.js";
import { isDeepStrictEqual } from "node:util";
import { digest, fail, lock, secret, type Identity } from "../auth/index.js";
import { assess, catalog, discover, simulated } from "../catalog/index.js";
import { tx } from "../db/index.js";
import { inputs, outputs, mealInput } from "./schema.js";
type Snapshot = { cart: Cart; address: Address; prep: number };
const paise = (value: number) => Math.round(value * 100);
function edit(lines: Map<string, number>, e: Edit) {
  const {
    dish_id: id,
    operation = "add",
    quantity = 1,
    replace_dish_id: old,
  } = e;
  if (operation === "clear") {
    lines.clear();
    return;
  }
  if (!id) fail("AMBIGUOUS", "Choose an exact dish ID");
  if (operation === "replace") {
    if (!old || !lines.delete(old))
      fail("NO_MATCH", "Choose a current line to replace");
  } else if (old) fail("INVALID_INPUT", "Use replace");
  if (operation === "set" && quantity === 0) {
    if (!lines.delete(id)) fail("NO_MATCH");
    return;
  }
  const next = quantity + (operation === "set" ? 0 : lines.get(id) || 0);
  if (!quantity || next > 99) fail("INVALID_QUANTITY");
  lines.set(id, next);
}
async function quote(
  db: PoolClient,
  p: Profile,
  address: Address,
  lines: Map<string, number>,
  revision: number,
  strict: boolean,
  e?: Edit,
): Promise<Snapshot> {
  const rows = await catalog(db, null, undefined, [...lines.keys()]);
  if (rows.length !== lines.size) fail("NO_MATCH", "Unknown dish", 404);
  const restaurant_id = rows[0]?.r.id ?? null;
  if (rows.some(({ r }) => r.id !== restaurant_id))
    fail(
      "RESTAURANT_CONFLICT",
      "Clear the cart explicitly before switching restaurants",
    );
  if (
    e?.restaurant_id &&
    e.dish_id &&
    lines.has(e.dish_id) &&
    restaurant_id !== e.restaurant_id
  )
    fail("NO_MATCH", "Dish and restaurant do not match");
  let prep = 0,
    eta_minutes = 0,
    cost = 0,
    reason = "";
  const items = rows.map(({ r, d }) => {
    const checked = assess(d, r, p, address);
    reason ||= checked.reasons[0] || "";
    const quantity = lines.get(d.id)!;
    cost += paise(d.price) * quantity;
    prep = Math.max(prep, d.prep_minutes);
    eta_minutes = Math.max(eta_minutes, checked.eta_minutes);
    return { dish_id: d.id, name: d.name, quantity, price: d.price };
  });
  const left = p.budget == null ? null : paise(p.budget) - cost;
  if (left !== null && left < 0) reason ||= "BUDGET_EXCEEDED";
  if (strict && reason) {
    // Suggest standalone options only. Never assume permission to substitute.
    const alternatives = await discover(db, p, address, {});
    if (!("restaurants" in alternatives))
      throw Error("Expected restaurant search");
    const choices = alternatives.restaurants.slice(0, 2).map((r) => {
      const d = r.dishes[0];
      return d.id + " at " + r.id + " (₹" + d.price + ")";
    });
    fail(
      reason,
      reason === "BUDGET_EXCEEDED" ? "Over budget" : undefined,
      422,
      choices?.length
        ? "Eligible standalone choices: " +
            choices.join(", ") +
            ". Review before replacing."
        : "No eligible alternatives found. Check the destination and constraints.",
    );
  }
  return {
    cart: {
      revision,
      restaurant_id,
      items,
      total: cost / 100,
      remaining_budget: left === null ? null : left / 100,
      eta_minutes,
      eligible: !reason,
    },
    prep,
    address,
  };
}
type RecordRow = {
  id: string;
  snapshot: Snapshot;
  placed: Date;
  cancelled: Date | null;
  age: number;
};
export function receipt(row: RecordRow): Order {
  const { cart, prep } = row.snapshot;
  const age = row.age;
  const status = row.cancelled
    ? "CANCELLED"
    : age >= Math.max(prep * 60 + 1, cart.eta_minutes * 60)
      ? "DELIVERED"
      : age >= prep * 60
        ? "OUT_FOR_DELIVERY"
        : age >= 60
          ? "PREPARING"
          : age >= 15
            ? "ACCEPTED"
            : "PLACED";
  return {
    ...cart,
    order_id: row.id,
    status,
    cancellable: status === "PLACED" || status === "ACCEPTED",
    placed_at: row.placed.toISOString(),
  };
}
export async function orders(
  db: PoolClient,
  owner: string,
  id?: string,
  cancel = false,
) {
  const rows = (
    await db.query(
      "select *,extract(epoch from clock_timestamp()-placed)::float8 age from orders where owner=$1 and ($2::uuid is null or id=$2) order by placed desc for update",
      [owner, id],
    )
  ).rows as RecordRow[];
  if (id && !rows.length) fail("NO_MATCH", "Order not found", 404);
  if (cancel) {
    const result = await db.query(
      "update orders set cancelled=clock_timestamp() where owner=$1 and id=$2 and cancelled is null and placed>clock_timestamp()-interval '60 seconds' returning cancelled",
      [owner, id],
    );
    if (!result.rowCount)
      fail("CANCELLATION_CLOSED", "Order cannot be cancelled", 409);
    rows[0].cancelled = result.rows[0].cancelled;
  }
  return rows.map(receipt);
}
async function challenge(
  db: PoolClient,
  owner: string,
  snapshot: Snapshot,
  step: 1 | 2,
  confirmation_id = secret(),
) {
  const { cart, address } = snapshot;
  const { rows } = await db.query(
    "insert into previews(digest,owner,snapshot) values($1,$2,$3) returning expires",
    [digest(confirmation_id), owner, { ...snapshot, step }],
  );
  return {
    ...cart,
    address,
    step,
    steps: cart.total > 2000 ? 2 : 1,
    confirmation_id,
    expires_at: rows[0].expires.toISOString(),
  };
}
type Name = keyof Tools;
async function execute(
  db: PoolClient,
  owner: string,
  u: Awaited<ReturnType<typeof lock>>,
  name: Name,
  raw: unknown,
  nonce: string,
) {
  // Malformed current preferences must not prevent cancelling an existing order.
  if (name === "track_order" || name === "cancel_order")
    return (
      await orders(
        db,
        owner,
        inputs[name].parse(raw).order_id,
        name === "cancel_order",
      )
    )[0];
  const p = searchContext(u).effective;
  const addresses = [
    ...u.addresses.filter((a) => a.city === p.city),
    simulated(p.city),
  ];
  let address: Address = addresses[0];
  if (name === "search_restaurants" || name === "get_menu")
    return discover(db, p, address, inputs[name].parse(raw));
  let revision = u.revision;
  const lines = new Map<string, number>(
    (
      await db.query("select dish,qty from cart where owner=$1", [owner])
    ).rows.map((x) => [x.dish, x.qty]),
  );
  const change =
    name === "add_to_cart" ? inputs.add_to_cart.parse(raw) : undefined;
  const preview =
    name === "preview_order" ? inputs.preview_order.parse(raw) : undefined;
  const expected = change?.expected_revision ?? preview?.expected_revision;
  if (expected !== undefined && expected !== revision)
    fail("CART_CHANGED", "Refresh cart", 409);
  if (change) {
    if (
      change.operation === "replace" &&
      change.replace_dish_id &&
      change.dish_id &&
      lines.has(change.replace_dish_id)
    ) {
      const pair = await catalog(db, null, undefined, [
        change.replace_dish_id,
        change.dish_id,
      ]);
      if (pair.length === 2 && pair[0].r.id !== pair[1].r.id)
        fail(
          "RESTAURANT_CONFLICT",
          "Clear the cart explicitly before switching restaurants",
        );
    }
    edit(lines, change);
    revision++;
    if (!lines.size) p.budget = applyLimits(u.profile, u.limits).budget;
  }
  if (preview?.address_id)
    address =
      addresses.find((a) => a.id === preview.address_id) ??
      fail("NO_MATCH", "Address not found", 404);
  if (preview?.budget && preview.budget < (p.budget ?? Infinity)) {
    p.budget = preview.budget;
    await db.query("update customers set cap=$1 where id=$2", [
      paise(p.budget),
      owner,
    ]);
  }
  const place =
    name === "place_order" ? inputs.place_order.parse(raw) : undefined;
  let previous: (Snapshot & { step: 1 | 2 }) | undefined;
  let key = "";
  if (place) {
    key = digest(place.confirmation_id);
    const row = (
      await db.query(
        "select *,expires<=clock_timestamp() expired from previews where digest=$1 and owner=$2 for update",
        [key, owner],
      )
    ).rows[0];
    if (!row) fail("NO_MATCH", "Unknown confirmation", 404);
    if (row.used) fail("ALREADY_USED", "Confirmation consumed", 409);
    if (row.expired) fail("PREVIEW_EXPIRED", "Review again", 409);
    previous = row.snapshot;
    if (!previous || previous.cart.revision !== revision)
      fail("CART_CHANGED", "Review again", 409);
    address =
      addresses.find((a) => a.id === previous!.address.id) ??
      fail("CART_CHANGED", "Address changed", 409);
  }
  const snapshot = await quote(
    db,
    p,
    address,
    lines,
    revision,
    name !== "view_cart",
    change,
  );
  if (name === "view_cart") return snapshot.cart;
  if (change) {
    await db.query("delete from cart where owner=$1", [owner]);
    await db.query(
      "insert into cart select $1, * from unnest($2::text[],$3::int[])",
      [owner, [...lines.keys()], [...lines.values()]],
    );
    await db.query(
      "update customers set revision=$2,cap=case when $3 then cap end where id=$1",
      [owner, revision, !!lines.size],
    );
    return snapshot.cart;
  }
  if (!lines.size) fail("EMPTY_CART");
  if (preview) return challenge(db, owner, snapshot, 1);
  if (
    !previous ||
    !place ||
    !isDeepStrictEqual(previous, { ...snapshot, step: previous.step })
  )
    fail("CART_CHANGED", "Review again", 409);
  if (
    !(
      await db.query(
        "update previews set used=true where owner=$1 and digest=$2 and expires>clock_timestamp() and not used",
        [owner, key],
      )
    ).rowCount
  )
    fail("PREVIEW_EXPIRED", "Review again", 409);
  if (snapshot.cart.total > 2000 && previous.step === 1)
    return {
      ...(await challenge(
        db,
        owner,
        snapshot,
        2,
        digest(nonce + ":" + place.confirmation_id),
      )),
      code: "SECOND_CONFIRMATION_REQUIRED",
    };
  const result = await db.query(
    "insert into orders(owner,preview,snapshot) values($1,$2,$3) returning *,0 age",
    [owner, key, snapshot],
  );
  await db.query("delete from cart where owner=$1", [owner]);
  await db.query(
    "update customers set revision=revision+1,cap=null where id=$1",
    [owner],
  );
  return receipt(result.rows[0]);
}
// An explicit cart edit only. Never chain a preview or placement here.
export async function addMeal(user: Identity, body: unknown): Promise<Cart> {
  const meal: AddMeal = mealInput.parse(body);
  const payload = digest(JSON.stringify(["add_meal", meal]));
  return tx(async (db) => {
    const account = await lock(db, user);
    const {
      rows: [prior],
    } = await db.query(
      "select payload,result from receipts where owner=$1 and key=$2",
      [user.owner, meal.request_id],
    );
    if (prior) {
      if (prior.payload !== payload)
        fail("REQUEST_CONFLICT", "Use a new request ID", 409);
      return outputs.view_cart.parse(prior.result);
    }
    if (meal.expected_revision !== account.revision)
      fail("CART_CHANGED", "Refresh the cart and choose again", 409);
    if (
      (
        await db.query("select 1 from cart where owner=$1 limit 1", [
          user.owner,
        ])
      ).rowCount
    )
      fail(
        "CART_NOT_EMPTY",
        "Review your existing cart before adding a meal",
        409,
      );

    const p = searchContext(account).effective;
    const address =
      account.addresses.find((a) => a.city === p.city) ?? simulated(p.city);
    const lines = new Map(meal.items.map((i) => [i.dish_id, i.quantity]));
    const { cart } = await quote(
      db,
      p,
      address,
      lines,
      account.revision + 1,
      true,
    );
    if (
      cart.restaurant_id !== meal.restaurant_id ||
      cart.items.some(
        (i) =>
          meal.items.find((m) => m.dish_id === i.dish_id)?.price !== i.price,
      )
    )
      fail(
        "MEAL_CHANGED",
        "Refresh meal options and check current prices",
        409,
      );

    await db.query(
      "insert into cart select $1, * from unnest($2::text[],$3::int[])",
      [user.owner, [...lines.keys()], [...lines.values()]],
    );
    await db.query("update customers set revision=$2 where id=$1", [
      user.owner,
      cart.revision,
    ]);
    await db.query(
      "insert into receipts(owner,key,payload,result) values($1,$2,$3,$4)",
      [user.owner, meal.request_id, payload, cart],
    );
    return cart;
  });
}
export async function call(user: Identity, name: Name, body: unknown) {
  const args = inputs[name].parse(body);
  return tx(async (db) => {
    const u = await lock(db, user);
    const id = "request_id" in args ? args.request_id : undefined;
    const payload = digest(JSON.stringify([name, args]));
    if (id) {
      const old = (
        await db.query("select * from receipts where owner=$1 and key=$2", [
          user.owner,
          id,
        ])
      ).rows[0];
      if (old) {
        if (old.payload !== payload)
          fail("REQUEST_CONFLICT", "Use a new request ID", 409);
        if (
          old.result.code === "SECOND_CONFIRMATION_REQUIRED" &&
          "confirmation_id" in args
        )
          old.result.confirmation_id = digest(
            old.result.nonce + ":" + args.confirmation_id,
          );
        return outputs[name].parse(old.result);
      }
    }
    // A fresh nonce makes step two unpredictable until rotation. On retries
    // the same caller supplies the original secret, so no raw ID is cached.
    const nonce = name === "place_order" ? secret() : "";
    const result = outputs[name].parse(
      await execute(db, user.owner, u, name, args, nonce),
    );
    if (id)
      await db.query("insert into receipts values($1,$2,$3,$4)", [
        user.owner,
        id,
        payload,
        {
          ...result,
          confirmation_id: undefined,
          nonce: "code" in result ? nonce : undefined,
        },
      ]);
    return result;
  });
}
