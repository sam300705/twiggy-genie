import type {
  Cart,
  Order,
  Restaurant,
  Dish,
  Edit,
  Profile,
  Review,
} from "../../shared/contracts/index.js";
import { useState, useEffect, useId, useRef } from "react";
import {
  Minus,
  Plus,
  ShoppingBag,
  Check,
  Clock,
  Star,
  RefreshCw,
  MapPin,
} from "lucide-react";
import { validReview } from "./api.js";

export type Change = (edit: Edit) => void;
const count = (c: Cart) => c.items.reduce((n, i) => n + i.quantity, 0);
const balance = (c: Cart) =>
  c.remaining_budget == null ? "No cap" : "₹" + c.remaining_budget + " left";
export function Bill({
  c,
  edit,
  receipt = false,
}: {
  c: Cart;
  edit?: Change;
  receipt?: boolean;
}) {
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
              ₹{(Math.round(l.price * 100) * l.quantity) / 100}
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
        <span>
          ₹
          {c.items.reduce(
            (n, l) => n + l.quantity * Math.round(l.price * 100),
            0,
          ) / 100}
        </span>
      </div>
      <h3 className="row">
        Total <span>₹{c.total}</span>
      </h3>
      <p>
        {receipt ? "Estimate at checkout" : balance(c)} · {c.eta_minutes} min
        {!receipt && " ETA"}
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
  const description = useId();
  const destination = useId();
  const retry = useRef<HTMLButtonElement>(null);
  const actionFocused = useRef(false);
  useEffect(() => {
    if (!valid && actionFocused.current) retry.current?.focus();
  }, [valid]);
  const first = r.steps === 2 && r.step === 1;
  useEffect(() => {
    if (!valid) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [valid]);
  return (
    <>
      <div className="reviewSummary">
        <div className="orderHeading">
          <b>
            Approval {r.step} of {r.steps}
          </b>
          <strong>₹{r.total}</strong>
        </div>
        <p id={destination}>
          <MapPin aria-hidden="true" /> Simulated delivery to{" "}
          <b>
            {r.address.label}, {r.address.city}
          </b>
          <br />
          <small>
            {r.address.lat}, {r.address.lng}
          </small>
        </p>
      </div>
      <Bill c={r} />
      <p>
        Verify allergies with the restaurant.{" "}
        {r.steps === 2 ? "Two approvals required above ₹2,000." : ""}
      </p>
      <p
        role="status"
        id={description}
        aria-atomic="true"
        className="reviewStatus"
      >
        {!valid
          ? "Review expired or changed. Refresh and check the new bill before approving."
          : first
            ? "Step 1 only reviews the amount. Step 2 places the order."
            : "This confirmation places your order. No real payment or delivery."}
      </p>
      {valid ? (
        <>
          <p role="timer" aria-live="off">
            Review expires in{" "}
            {Math.max(0, Math.ceil((Date.parse(r.expires_at) - now) / 1000))}s
            {" · "}
            <time dateTime={r.expires_at}>
              {new Date(r.expires_at).toLocaleTimeString()}
            </time>
          </p>
          <button
            className="primary wide sticky"
            aria-describedby={destination + " " + description}
            onFocus={() => {
              actionFocused.current = true;
            }}
            onBlur={() => {
              actionFocused.current = false;
            }}
            onClick={() => {
              if (validReview(r, c.revision)) approve();
              else tick(Date.now());
            }}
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
        <button ref={retry} className="primary wide" onClick={refresh}>
          Refresh review
        </button>
      )}
    </>
  );
}

const stages = [
  ["PLACED", "Placed"],
  ["ACCEPTED", "Accepted"],
  ["PREPARING", "Preparing"],
  ["OUT_FOR_DELIVERY", "Out for delivery"],
  ["DELIVERED", "Delivered"],
] as const;

export function Orders({
  orders,
  busy,
  failed,
  checked,
  refresh,
  cancel,
}: {
  orders: Order[];
  busy: boolean;
  failed: boolean;
  checked?: Date;
  refresh: () => void;
  cancel: (o: Order) => void;
}) {
  return (
    <>
      <div className="orderHeading">
        <b className="simTag">Simulated delivery</b>
        <button
          className="outline"
          aria-disabled={busy}
          onKeyDown={(e) => {
            if (e.repeat && e.key === "Enter") e.preventDefault();
          }}
          onClick={() => {
            if (!busy) refresh();
          }}
        >
          <RefreshCw aria-hidden="true" /> Refresh orders
        </button>
      </div>
      {failed ? (
        <p>
          Updates unavailable. Refresh orders before relying on earlier details.
        </p>
      ) : checked ? (
        <small>
          Last checked{" "}
          <time dateTime={checked.toISOString()}>
            {checked.toLocaleTimeString()}
          </time>
        </small>
      ) : null}
      {orders.length ? (
        orders.map((o) => (
          <Receipt
            key={o.order_id}
            o={o}
            busy={busy}
            failed={failed}
            cancel={() => cancel(o)}
          />
        ))
      ) : busy ? (
        <p role="status">Loading orders…</p>
      ) : (
        !failed && <p>No orders yet.</p>
      )}
    </>
  );
}

export function Receipt({
  o,
  cancel,
  busy = false,
  failed = false,
}: {
  o: Order;
  cancel: () => void;
  busy?: boolean;
  failed?: boolean;
}) {
  const step = stages.findIndex(([s]) => s === o.status);
  const terminal = o.status === "DELIVERED" || o.status === "CANCELLED";
  const eligible =
    o.cancellable && (o.status === "PLACED" || o.status === "ACCEPTED");
  const id = useId(),
    eligibility = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const cancelFocused = useRef(false);
  useEffect(() => {
    if (cancelFocused.current && (!eligible || failed)) {
      cancelFocused.current = false;
      heading.current?.focus();
    }
  }, [eligible, failed]);
  return (
    <article className="orderCard" aria-labelledby={id}>
      <small>
        <time dateTime={o.placed_at}>
          {new Date(o.placed_at).toLocaleString()}
        </time>{" "}
        · {o.restaurant_id}
      </small>
      <h3
        ref={heading}
        tabIndex={-1}
        id={id}
        aria-live="polite"
        aria-atomic="true"
      >
        {o.status.replaceAll("_", " ")} · ₹{o.total}
      </h3>
      <small>Order {o.order_id}</small>
      {step >= 0 && (
        <ol className="orderSteps" role="list" aria-label="Delivery progress">
          {stages.map(([status, label], i) => (
            <li
              key={status}
              aria-current={i === step ? "step" : undefined}
              className={i < step ? "passed" : undefined}
            >
              {i < step ? (
                <Check aria-hidden="true" />
              ) : (
                <span aria-hidden="true">{i + 1}</span>
              )}
              {label}
              {i === step && (
                <strong>{terminal ? "Complete" : "Current"}</strong>
              )}
              {i === step + 1 && <small>Next</small>}
            </li>
          ))}
        </ol>
      )}
      {o.status === "CANCELLED" ? (
        <p>This simulated order was cancelled. Delivery stopped.</p>
      ) : (
        !terminal && (
          <p>
            <Clock aria-hidden="true" /> Original estimate: {o.eta_minutes} min
            from placement.
          </p>
        )
      )}
      <details>
        <summary>Receipt</summary>
        <Bill c={o} receipt />
      </details>
      {!terminal &&
        (failed ? (
          <p>Refresh to check cancellation availability.</p>
        ) : eligible ? (
          <div className="cancelBox">
            <small id={eligibility}>
              Cancellation is available for the first minute while placed or
              accepted. The server checks again when you confirm.
            </small>
            <button
              className="outline wide"
              aria-describedby={id + " " + eligibility}
              aria-disabled={busy}
              onFocus={() => {
                cancelFocused.current = true;
              }}
              onBlur={() => {
                cancelFocused.current = false;
              }}
              onKeyDown={(e) => {
                if (e.repeat && e.key === "Enter") e.preventDefault();
              }}
              onClick={() => {
                if (
                  !busy &&
                  confirm(
                    "Cancel order " +
                      o.order_id +
                      " for ₹" +
                      o.total +
                      "? This cannot be undone.",
                  )
                )
                  cancel();
              }}
            >
              Cancel order
            </button>
          </div>
        ) : (
          <small>Cancellation unavailable at this stage.</small>
        ))}
    </article>
  );
}
