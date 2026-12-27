import { Clock, Flame, Plus } from "lucide-react";

// v1 has no structured recommendation event. Only enhance the Captain's
// numbered list. Keep unrecognised prose intact and let chat revalidate IDs.
export function recommendations(text: string) {
  const pattern =
    /(\d+) · ([^·\n]+) · (D\d{4}) · (₹\d+(?:\.\d+)?) · (\d+ min) · spice ([0-5]\/5) · allergens: (none listed|(?:peanut|tree_nut|soy|egg|gluten|shellfish|dairy)(?:, (?:peanut|tree_nut|soy|egg|gluten|shellfish|dairy))*)/g;
  const cards = Array.from(
    text.matchAll(pattern),
    ([, rank, name, id, price, eta, heat, avoid]) => ({
      rank,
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
export function ResponseText({
  text,
  ask,
}: {
  text: string;
  ask?: (message: string) => void;
}) {
  const { cards, prose } = recommendations(text);
  return (
    <div className="message">
      {prose && <p>{prose}</p>}
      {!!cards.length && (
        <div className="grid">
          {cards.map(({ rank, name, id, price, eta, heat, avoid }) => (
            <section key={rank + id} className="card choice">
              <div className="row">
                <small>
                  #{rank} · {id}
                </small>
                <strong>{price}</strong>
              </div>
              <h3>{name}</h3>
              <div className="facts">
                <Clock />
                {eta}
                <Flame />
                Spice {heat}
              </div>
              <p>Allergens: {avoid}</p>
              {ask && (
                <button
                  className="outline wide"
                  onClick={() => ask("Add " + id)}
                >
                  Add {id}
                  <Plus />
                </button>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
