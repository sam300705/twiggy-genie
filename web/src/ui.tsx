import { useRef, useLayoutEffect, useState, type ReactNode } from "react";
import {
  X,
  Flame,
  Leaf,
  Timer,
  ArrowUpRight,
  Sparkles,
  Soup,
} from "lucide-react";
import type { Profile, Address } from "../../shared/contracts/index.js";
export function Logo() {
  return (
    <strong className="logo">
      <i>
        <Soup />
        <Sparkles />
      </i>
      Twiggy<span>Genie</span>
    </strong>
  );
}
export function Suggestions({ ask }: { ask: (s: string) => void }) {
  return (
    <div className="ideas">
      {[Flame, Leaf, Timer].map((Icon, i) => {
        const prompt = [
          "Something spicy under ₹300",
          "Find me a vegetarian dinner",
          "What’s the fastest meal nearby?",
        ][i];
        return (
          <button key={prompt} onClick={() => ask(prompt)}>
            <i>
              <Icon />
            </i>
            {prompt}
            <ArrowUpRight />
          </button>
        );
      })}
    </div>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const opener = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row top">
        <h2>{title}</h2>
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export const initial: Profile = {
  city: "Bengaluru",
  diet: "veg",
  allergens: [],
  budget: null,
};
export function settings(data: FormData): Profile {
  return {
    city: String(data.get("city")),
    diet: data.get("diet") as Profile["diet"],
    allergens: data.getAll("avoid").map(String),
    budget: Number(data.get("budget")) || null,
  };
}
export function Preferences({ p = initial }: { p?: Profile }) {
  return (
    <>
      <div className="pair">
        <label>
          City
          <select name="city" defaultValue={p.city}>
            {[
              "Bengaluru",
              "Chennai",
              "Delhi",
              "Hyderabad",
              "Mumbai",
              "Pune",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Diet
          <select name="diet" defaultValue={p.diet}>
            <option value="veg">Vegetarian</option>
            <option value="nonveg">All foods</option>
            <option value="jain">Jain</option>
          </select>
        </label>
      </div>
      <label>
        Budget in ₹ (optional)
        <input
          type="number"
          name="budget"
          min="1"
          defaultValue={p.budget ?? ""}
        />
      </label>
      <fieldset>
        <legend>Allergens to avoid</legend>
        {[
          "peanut",
          "tree_nut",
          "soy",
          "dairy",
          "egg",
          "shellfish",
          "gluten",
        ].map((a) => (
          <label key={a}>
            <input
              name="avoid"
              type="checkbox"
              value={a}
              defaultChecked={p.allergens.includes(a)}
            />
            {a.replace("_", " ")}
          </label>
        ))}
      </fieldset>
      <small>
        Based on listed allergens only. Confirm severe allergies with the
        restaurant.
      </small>
    </>
  );
}
export function Destination({ address }: { address?: Address }) {
  return (
    <>
      <h3>Delivery point</h3>
      <label>
        Address label
        <input required name="label" defaultValue={address?.label} />
      </label>
      <div className="pair">
        {["lat", "lng"].map((key, i) => (
          <label key={key}>
            {i ? "Longitude" : "Latitude"}
            <input
              required
              type="number"
              name={key}
              step="any"
              min={i ? -180 : -90}
              max={i ? 180 : 90}
              defaultValue={i ? address?.lng : address?.lat}
            />
          </label>
        ))}
      </div>
    </>
  );
}
export function Connect() {
  const endpoint = location.origin + "/mcp";
  const [note, set] = useState("");
  return (
    <>
      <p>
        In MCP Inspector, select Streamable HTTP. Use HTTPS outside local
        development.
      </p>
      <code>{endpoint}</code>
      <button
        className="outline"
        onClick={() =>
          !navigator.clipboard
            ? set("Select the address to copy manually.")
            : navigator.clipboard.writeText(endpoint).then(
                () => set("Copied"),
                () => set("Select the address to copy manually."),
              )
        }
      >
        Copy endpoint
      </button>
      <p role="status">{note}</p>
      <p>
        In a trusted client, set Authorization to Bearer followed by your
        server-issued token. Never paste it in chat or a URL. Connect and choose
        List Tools. Sign out to revoke the web session. Replace expired
        credentials through the issuer.
      </p>
      <details>
        <summary>v1 tools</summary>
        {"search_restaurants get_menu add_to_cart view_cart preview_order place_order track_order cancel_order"
          .split(" ")
          .map((t) => (
            <p key={t}>{t}</p>
          ))}
      </details>
    </>
  );
}
