import type {
  Cart,
  Order,
  Restaurant,
  Dish,
  Edit,
  Profile,
  Review,
} from "../../shared/contracts/index.js";
import { useState, useEffect } from "react";
import { Minus, Plus, ShoppingBag, Check, Clock, Star } from "lucide-react";
import { validReview } from "./api.js";

export type Change = (edit: Edit) => void;
const count = (c: Cart) => c.items.reduce((n, i) => n + i.quantity, 0);
const balance = (c: Cart) =>
  c.remaining_budget == null ? "No cap" : "₹" + c.remaining_budget + " left";
export function Bill({ c, edit }: { c: Cart; edit?: Change }) {
  return (
    <>
      <b>{c.restaurant_id}</b>
      {c.items.map((l) => {
        const set = (quantity: number) =>
          edit?.({ operation: "set", quantity, dish_id: l.dish_id });
        return (
          <article key={l.dish_id}>
            <div className="row">
              <b>
                {l.quantity} × {l.name}
              </b>
              ₹{l.price * l.quantity}
            </div>
            <small>
              {l.dish_id} · ₹{l.price} each
            </small>
            {edit && (
              <div className="row">
                <button
                  aria-label={"Decrease " + l.dish_id}
                  onClick={() => set(l.quantity - 1)}
                >
                  <Minus />
                </button>
                {l.quantity}
                <button
                  aria-label={"Increase " + l.dish_id}
                  onClick={() => set(l.quantity + 1)}
                >
                  <Plus />
                </button>
                <button className="push link" onClick={() => set(0)}>
                  Remove
                </button>
              </div>
            )}
          </article>
        );
      })}
      <div className="row">
        Subtotal{" "}
        <span>₹{c.items.reduce((n, l) => n + l.quantity * l.price, 0)}</span>
      </div>
      <h3 className="row">
        Total <span>₹{c.total}</span>
      </h3>
      <p>
        {balance(c)} · {c.eta_minutes} min ETA
      </p>
    </>
  );
}
export function Basket({
  c,
  previous,
  edit,
  review,
  p,
  name,
}: {
  c: Cart;
  previous?: Cart;
  edit: Change;
  review: () => void;
  p: Profile;
  name?: string;
}) {
  const removed = previous?.items.find(
    (l) => !c.items.some((i) => i.dish_id === l.dish_id),
  );
  return (
    <>
      <h2>
        <ShoppingBag /> Your cart ({count(c)})
      </h2>
      {previous && (
        <details open className="change">
          <summary>What changed?</summary>
          {count(previous)} → {count(c)} portions · ₹{previous.total} → ₹
          {c.total}
          <br />
          {balance(previous)} → {balance(c)}
          <br />
          ETA {previous.eta_minutes} → {c.eta_minutes} min
          <p>
            {p.diet} · Avoid {p.allergens.join(", ") || "none specified"} · New
            review required
          </p>
          {removed &&
            (!c.restaurant_id ||
              c.restaurant_id === previous.restaurant_id) && (
              <button
                onClick={() =>
                  edit({
                    operation: "add",
                    dish_id: removed.dish_id,
                    quantity: removed.quantity,
                  })
                }
              >
                Restore {removed.dish_id}
              </button>
            )}
        </details>
      )}
      {!c.items.length ? (
        <div className="empty">
          <ShoppingBag />
          <h3>Ready when you are</h3>Pick a dish or ask Genie to find one.
        </div>
      ) : (
        <>
          <h3>{name}</h3>
          <Bill c={c} edit={edit} />
          {!c.eligible && (
            <p>Check your preferences and remove incompatible dishes.</p>
          )}
          <button
            className="primary wide"
            disabled={!c.eligible}
            onClick={review}
          >
            Review order · ₹{c.total}
          </button>
          <button
            className="wide"
            onClick={() =>
              edit({
                operation: "clear",
                dish_id: c.items[0].dish_id,
                quantity: 0,
              })
            }
          >
            Clear cart
          </button>
        </>
      )}
    </>
  );
}
export function DishCard({
  r,
  d,
  toggle,
  c,
  edit,
}: {
  r: Restaurant;
  d: Dish;
  toggle?: React.ReactNode;
  c: Cart;
  edit: Change;
}) {
  const other = c.restaurant_id && c.restaurant_id !== r.id;
  const line = c.items.length === 1 ? c.items[0] : null;
  const saving = line ? (line.price - d.price) * line.quantity : 0;
  const blocked = !d.eligible || !r.is_open || !!other;
  return (
    <section className="card">
      <small>
        {d.veg_type} {d.jain_friendly ? "· Jain friendly" : ""} · {d.id} · ★{" "}
        {d.rating}
      </small>
      <h3>{d.name}</h3>
      <span>
        <b>₹{d.price}</b> per serving · {d.eta_minutes} min ETA
      </span>
      <p>
        {d.prep_minutes} min prep · Spice {d.spice_level}/5
        <br />
        Allergens: {d.allergens.join(", ") || "None listed · Safety unknown"}
      </p>
      <details>
        <summary>{blocked ? "Why unavailable?" : "Why this fits"}</summary>
        {other
          ? "Clear your cart before switching restaurants."
          : !r.is_open
            ? "Closed"
            : !d.eligible
              ? d.reasons.join(", ") || "Check profile restrictions"
              : "Open · Eligible for your profile. " +
                (c.remaining_budget == null
                  ? "No spending cap."
                  : d.price <= c.remaining_budget
                    ? "Within remaining budget."
                    : "Exceeds remaining budget.")}{" "}
        Verify allergens directly.
      </details>
      {toggle}
      <button
        className="outline wide"
        disabled={blocked}
        onClick={() => edit({ operation: "add", dish_id: d.id, quantity: 1 })}
      >
        Add {d.id} <Plus />
      </button>
      {!blocked && line && saving > 0 && (
        <button
          className="link wide"
          onClick={() =>
            edit({
              operation: "replace",
              dish_id: d.id,
              quantity: line.quantity,
              replace_dish_id: line.dish_id,
            })
          }
        >
          Swap {line.quantity} × {line.dish_id} · Save ₹{saving}
        </button>
      )}
    </section>
  );
}
const cuisines = [
  "South Indian",
  "Chinese",
  "Biryani",
  "Street Food",
  "Healthy",
  "Desserts",
  "North Indian",
  "Seafood",
];
export function Venue({ r, menu }: { r: Restaurant; menu: () => void }) {
  const tile = cuisines.indexOf(r.cuisine);
  return (
    <section className="card venue">
      {tile >= 0 && (
        <div
          className="food"
          role="img"
          aria-label={r.cuisine + " cuisine illustration"}
          style={{
            backgroundPosition:
              (tile % 3) * 50 + "% " + Math.floor(tile / 3) * 50 + "%",
          }}
        />
      )}
      <small>
        <Star /> {r.rating} · {r.cuisine} · {r.is_open ? "Open" : "Closed"}
      </small>
      <h3>{r.name}</h3>
      <small>
        {r.id} · {r.city}
      </small>
      {r.dishes?.slice(0, 1).map((d) => (
        <p key={d.id}>
          {d.name} · ₹{d.price} · {d.eta_minutes} min
        </p>
      ))}
      <button className="outline wide" onClick={menu}>
        View menu
      </button>
    </section>
  );
}
export function Checkout({
  r,
  c,
  approve,
  refresh,
}: {
  r: Review;
  c: Cart;
  approve: () => void;
  refresh: () => void;
}) {
  const [now, tick] = useState(Date.now);
  const valid = validReview(r, c.revision, now);
  const first = r.steps === 2 && r.step === 1;
  useEffect(() => {
    if (!valid) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [valid]);
  return (
    <>
      <b>
        Approval {r.step} of {r.steps}
      </b>
      <p>
        {r.address.label}, {r.address.city} · {r.address.lat}, {r.address.lng}
      </p>
      <Bill c={r} />
      <p>
        Verify allergies with the restaurant.{" "}
        {r.steps === 2 ? "Two approvals required above ₹2,000." : ""}
      </p>
      <p role="status">
        {!valid
          ? "Review expired or changed. Refresh and check the new bill before approving."
          : first
            ? "Step 1 only reviews the amount. Step 2 places the order."
            : "This confirmation places your order."}
      </p>
      {valid ? (
        <>
          <p role="timer" aria-live="off">
            Review expires in{" "}
            {Math.ceil((Date.parse(r.expires_at) - now) / 1000)}s
          </p>
          <button
            className="primary wide sticky"
            onClick={approve}
            onKeyDown={(e) => {
              if (e.repeat && e.key === "Enter") e.preventDefault();
            }}
          >
            {first
              ? "Approve step 1"
              : r.step === 2
                ? "Final confirmation"
                : "Confirm"}{" "}
            ₹{r.total}
          </button>
        </>
      ) : (
        <button className="primary wide" onClick={refresh}>
          Refresh review
        </button>
      )}
    </>
  );
}
const statuses = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];
export function Receipt({ o, cancel }: { o: Order; cancel: () => void }) {
  const step = statuses.indexOf(o.status);
  return (
    <article>
      <small>
        {new Date(o.placed_at).toLocaleString()} · {o.order_id}
      </small>
      <h3>
        {o.status.replaceAll("_", " ")} · ₹{o.total}
      </h3>
      {step >= 0 && (
        <ol>
          {statuses.map((s, i) => (
            <li key={s} aria-current={i === step ? "step" : undefined}>
              {i <= step ? <Check /> : <Clock />}
              {s.replaceAll("_", " ")}
              {i === step + 1 ? " · Next" : ""}
            </li>
          ))}
        </ol>
      )}
      <details>
        <summary>Receipt</summary>
        <Bill c={o} />
      </details>
      {o.cancellable ? (
        <button className="link" onClick={cancel}>
          Cancel order
        </button>
      ) : (
        <small>Cancellation unavailable</small>
      )}
    </article>
  );
}
