import { useState, useRef, type ReactNode } from "react";
import { Sheet } from "./ui.js";
import type { Dish } from "../../shared/contracts/index.js";
import { Clock, Flame, Plus } from "lucide-react";

// v1 has no structured recommendation event. Only enhance the Captain's
// numbered list. Keep unrecognised prose intact and let chat revalidate IDs.
export function recommendations(text: string) {
  const pattern =
    /(\d+) · ([^·\n]+) · (D\d{4}) · (₹\d+(?:\.\d+)?) · (\d+ min) · spice ([0-5]\/5) · allergens: (none listed|(?:peanut|tree_nut|soy|egg|gluten|shellfish|dairy)(?:, (?:peanut|tree_nut|soy|egg|gluten|shellfish|dairy))*)(?![a-z_,])/g;
  const quantity = Number(
    text.match(/Quantity requested: ([1-9]\d?)\.$/)?.[1] ?? 1,
  );
  const cards = Array.from(
    text.matchAll(pattern),
    ([, rank, name, id, price, eta, heat, avoid]) => ({
      rank,
      add: quantity > 1 ? `Add ${quantity} ${id}` : `Add ${id}`,
      quantity,
      name,
      id,
      price,
      eta,
      heat,
      avoid,
    }),
  );
  return { cards, prose: text.replace(pattern, "").trim() };
}

type Choice = ReturnType<typeof recommendations>["cards"][number];
export function menuChoice(d: Dish): Choice {
  return {
    id: d.id,
    name: d.name,
    quantity: 1,
    price: "₹" + d.price,
    eta: d.eta_minutes + " min",
    heat: d.spice_level + "/5",
    avoid: d.allergens.join(", ") || "none listed",
    add: "Add " + d.id,
    rank: "",
  };
}
export function requestedTotal({ price, quantity }: Choice) {
  return (Math.round(Number(price.slice(1)) * 100) * quantity) / 100;
}
function Facts({ choice: c }: { choice: Choice }) {
  return (
    <>
      <div className="row">
        <small>
          {c.rank && "#" + c.rank + " · "}
          {c.id}
        </small>
        <strong>{c.price}</strong>
      </div>
      <small>
        Per serving ·{" "}
        {c.quantity === 1
          ? "1 serving"
          : c.quantity + " × " + c.price + " = ₹" + requestedTotal(c)}
      </small>
      <h3>{c.name}</h3>
      <div className="facts">
        <Clock aria-hidden="true" />
        ETA {c.eta}
        <Flame aria-hidden="true" />
        Spice {c.heat}
      </div>
      <p>
        Allergens: {c.avoid}
        {c.avoid === "none listed" && " · Safety unknown"}
      </p>
    </>
  );
}
export function Options({
  choices,
  children,
}: {
  choices: Choice[];
  children: (c: Choice, toggle: ReactNode) => ReactNode;
}) {
  const [ids, select] = useState<string[]>([]);
  const [show, open] = useState(false);
  const heading = useRef<HTMLParagraphElement>(null);
  const selected = choices.filter((c) => ids.includes(c.id));
  const remove = (id: string) => select((old) => old.filter((x) => x !== id));
  const count = selected.length;
  return (
    <>
      {choices.length > 1 && (
        <div className="compareBar">
          <button
            className="dark"
            aria-haspopup="dialog"
            onClick={() => open(true)}
          >
            Compare ({count}/3)
          </button>
          <span role="status">
            {count === 3
              ? "Limit reached. Remove one to choose another."
              : count === 1
                ? "Select one more dish."
                : "Choose up to three dishes."}
          </span>
        </div>
      )}
      <div className="grid">
        {choices.map((c) => {
          const active = ids.includes(c.id);
          return children(
            c,
            choices.length > 1 && (
              <button
                className="pick"
                aria-label={"Compare " + c.id}
                aria-pressed={active}
                disabled={!active && count >= 3}
                onClick={() =>
                  active
                    ? remove(c.id)
                    : select((old) => (old.length < 3 ? [...old, c.id] : old))
                }
              >
                {active ? "✓ Selected" : "Compare"}
              </button>
            ),
          );
        })}
      </div>
      {show && (
        <Sheet title="Compare dishes" close={() => open(false)}>
          <p ref={heading} tabIndex={-1}>
            {count} of 3 selected.{" "}
            {count < 2
              ? "Choose at least two dishes to compare."
              : "Verify allergen information with the restaurant."}
          </p>
          <div className="comparison">
            {selected.map((c) => (
              <section key={c.id} className="card choice">
                <Facts choice={c} />
                <button
                  onClick={() => {
                    remove(c.id);
                    heading.current?.focus();
                  }}
                >
                  Remove {c.id}
                </button>
              </section>
            ))}
          </div>
          <div className="row">
            {!!count && (
              <button
                onClick={() => {
                  select([]);
                  heading.current?.focus();
                }}
              >
                Clear selection
              </button>
            )}
            <button className="outline" onClick={() => open(false)}>
              Back to dishes
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

export function ResponseText({
  text,
  ask,
  historical,
}: {
  text: string;
  ask?: (message: string) => void;
  historical: boolean;
}) {
  const { cards, prose } = recommendations(text);
  if (!cards.length || (!ask && !historical))
    return (
      <div className="message">
        <p>{text}</p>
      </div>
    );
  return (
    <div className="message">
      {historical ? (
        <p>Earlier suggestions · search again for current options.</p>
      ) : (
        <>
          {prose && <p>{prose}</p>}
          <small>
            Listed allergens only. Always verify with the restaurant.
          </small>
          <Options choices={cards}>
            {(c, toggle) => (
              <section key={c.id} className="card choice">
                <Facts choice={c} />
                <div className="actions">
                  {toggle}
                  <button className="outline" onClick={() => ask?.(c.add)}>
                    {c.add}
                    <Plus aria-hidden="true" />
                  </button>
                </div>
              </section>
            )}
          </Options>
        </>
      )}
    </div>
  );
}
