import type {
  SearchContext,
  SearchLimits,
} from "../../shared/contracts/index.js";
import { SlidersHorizontal } from "lucide-react";

export const cap = (value?: number | null) =>
  value == null ? "No cap" : "₹" + value;
export function room(value: number | null | undefined, total: number) {
  if (value == null) return "No cap";
  const remaining = (Math.round(value * 100) - Math.round(total * 100)) / 100;
  return remaining < 0 ? "₹" + -remaining + " over" : "₹" + remaining + " left";
}
const diets = { veg: "Vegetarian", nonveg: "Non-veg allowed", jain: "Jain" };
function limits(l: SearchLimits) {
  return (
    [
      l.diet && diets[l.diet],
      l.allergens?.length && "Exclude " + l.allergens.join(", "),
      l.budget != null && cap(l.budget),
    ]
      .filter(Boolean)
      .join(" · ") || "None"
  );
}
export function ContextBar({
  context,
  total,
  open,
  retry,
  busy,
}: {
  context?: SearchContext | null;
  total: number;
  open: () => void;
  retry: () => void;
  busy: boolean;
}) {
  if (!context)
    return (
      <div className="scope row">
        {context === null ? (
          <>
            <span role="status">Search settings unavailable</span>
            <button disabled={busy} onClick={retry}>
              Retry settings
            </button>
          </>
        ) : (
          "Checking search settings…"
        )}
      </div>
    );
  const { effective: e } = context;
  return (
    <button className="scope" aria-haspopup="dialog" onClick={open}>
      <SlidersHorizontal aria-hidden="true" />
      <span>
        <b>Active filters</b> · {e.city} · {diets[e.diet]}
        {e.allergens.length > 0 && " · Exclude " + e.allergens.join(", ")}
      </span>
      <b>{room(e.budget, total)}</b>
    </button>
  );
}
export function Settings({
  context: c,
  total,
  reset,
  busy,
}: {
  context: SearchContext;
  total: number;
  reset: () => void;
  busy: boolean;
}) {
  return (
    <>
      <div className="scope">
        <b>Effective budget · {cap(c.effective.budget)}</b>
        <br />₹{total} in cart · {room(c.effective.budget, total)}
      </div>
      <dl className="limits">
        <dt>Saved profile</dt>
        <dd>
          {c.profile.city} · {limits(c.profile)}
          {c.profile.budget == null && " · No cap"} <br />
          {!c.profile.allergens.length && "No saved exclusions"}
        </dd>
        <dt>Temporary search</dt>
        <dd>{limits(c.temporary)}</dd>
        <dt>Cart cap</dt>
        <dd>{cap(c.cart_budget)}</dd>
        <dt>Active now</dt>
        <dd>{limits(c.effective)}</dd>
      </dl>
      <p>
        The lowest cap applies. Heat and delivery time are search requests only.
        Check allergens with the restaurant.
      </p>
      <p>
        Reset sends “reset search” to Genie. Your saved profile, cart items and
        cart cap stay in place.
      </p>
      <button className="outline wide" disabled={busy} onClick={reset}>
        Reset temporary filters
      </button>
    </>
  );
}
export function Refine({
  context,
  total,
  draft,
}: {
  context: SearchContext;
  total: number;
  draft: (message: string) => void;
}) {
  const { budget } = context.effective;
  const left = budget == null ? null : Math.round((budget - total) * 100) / 100;
  // Repeating a saved diet or a remaining balance in a chat message
  // would create new session restrictions that survive profile changes.
  const example = "Show cheaper rice";
  return (
    <details className="refine">
      <summary>Refine your search · message examples</summary>
      <p>
        Choose a draft, edit it and send when ready. Language support varies.
        Check active filters after each reply.
      </p>
      {left != null && left <= 0 && (
        <p>No spending room left. Review your cart before adding anything.</p>
      )}
      {[
        ["English", example, "en"],
        ["Hinglish", "Chawal 25 minute mein", "hi-Latn"],
        ["Hindi", "२५ मिनट में चावल", "hi"],
      ].map(([label, message, lang]) => (
        <button key={label} onClick={() => draft(message)}>
          <b>{label}</b>
          <span lang={lang}>{message}</span>
        </button>
      ))}
    </details>
  );
}
