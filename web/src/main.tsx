import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, Plug, MapPin, Sparkles, ShieldCheck } from "lucide-react";
import { client } from "./api.js";
import {
  Logo,
  Sheet,
  Preferences,
  settings,
  initial,
  Connect,
  Suggestions,
} from "./ui.js";
import { Shop } from "./Shop.js";
import "./style.css";

function App() {
  const [session, enter] = useState<{
    token: string;
    prompt: string;
    demo: boolean;
  }>();
  const [panel, open] = useState("");
  const [error, report] = useState("");
  const [busy, set] = useState(false);
  async function login(prompt: string, form?: FormData) {
    if (busy) return;
    set(true);
    report("");
    try {
      const signup = panel === "Create account";
      const { token } = await client().json<{ token: string }>(
        form ? (signup ? "auth/signup" : "auth/login") : "eval/token",
        form
          ? {
              email: form.get("email"),
              password: form.get("password"),
              ...(signup ? { profile: settings(form) } : {}),
            }
          : initial,
      );
      if (!token) throw Error("Session unavailable");
      enter({ token, prompt, demo: !form });
      open("");
    } catch (e) {
      report(e instanceof Error ? e.message : "Unable to sign in. Try again.");
    } finally {
      set(false);
    }
  }
  if (session)
    return (
      <Shop
        key={session.token}
        {...session}
        exit={(reason = "") => {
          enter(undefined);
          report(reason);
        }}
      />
    );
  return (
    <>
      <header>
        <nav>
          <Logo />
          <button
            aria-label="Connect MCP"
            className="push"
            onClick={() => open("Connect MCP")}
          >
            <Plug />
            <span>Connect MCP</span>
          </button>
          <button className="outline" onClick={() => open("Sign in")}>
            Sign in
          </button>
          <button
            className="dark desktop"
            onClick={() => open("Create account")}
          >
            Create account
          </button>
        </nav>
      </header>
      <main className="welcome">
        <section>
          <b className="eyebrow">
            <Sparkles /> YOUR FOOD CONCIERGE
          </b>
          <h1>
            What are you
            <br />
            <em>hungry for?</em>
          </h1>
          <p>
            Tell Genie what you’re craving. Find a meal that fits your taste,
            budget and dietary needs.
          </p>
          <Suggestions ask={login} />
          <button
            className="primary wide"
            disabled={busy}
            onClick={() => login("")}
          >
            {busy ? "Starting…" : "Explore demo"}
            <ArrowRight />
          </button>
          <small className="center">
            <MapPin /> Bengaluru · Vegetarian · Editable demo profile
          </small>
          {!panel && error && <p role="alert">{error}</p>}
        </section>
        <figure>
          <img
            src="/biryani.webp"
            alt="Illustration of a paneer rice bowl with lime and raita"
          />
          <figcaption>
            <ShieldCheck />
            You approve every order
          </figcaption>
        </figure>
      </main>
      {panel && (
        <Sheet
          title={panel}
          close={() => {
            open("");
            report("");
          }}
        >
          {panel === "Connect MCP" ? (
            <Connect />
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                login("", new FormData(e.currentTarget));
              }}
            >
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  autoComplete={
                    panel === "Sign in" ? "current-password" : "new-password"
                  }
                  required
                  minLength={panel === "Sign in" ? 1 : 8}
                />
              </label>
              {panel === "Create account" && <Preferences />}
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="primary">
                {panel}
              </button>
              <button
                type="button"
                onClick={() => {
                  report("");
                  open(panel === "Sign in" ? "Create account" : "Sign in");
                }}
              >
                {panel === "Sign in" ? "Create account" : "Sign in"}
              </button>
            </form>
          )}
        </Sheet>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
