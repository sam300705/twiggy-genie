import { ResponseText } from "./Recommendations.js";
import { useState, useEffect, useRef } from "react";
import {
  MapPin,
  Plug,
  User,
  ReceiptText,
  ArrowUp,
  ShoppingBag,
  Search,
  Sparkles,
} from "lucide-react";
import type {
  Cart,
  Order,
  Profile,
  Address,
  Review,
  Tools,
  Edit,
  Restaurant,
  Events,
  ChatInput,
} from "../../shared/contracts/index.js";
import { ApiError, client, validReview } from "./api.js";
import {
  Logo,
  Sheet,
  Preferences,
  settings,
  Connect,
  Suggestions,
  Destination,
} from "./ui.js";
import { Basket, Venue, DishCard, Checkout, Receipt } from "./Commerce.js";

type Turn = {
  question: string;
  text: string;
  mode?: string;
  tools: { name: string; start: number; result?: string }[];
};
type Results = Tools["search_restaurants"][1];
export function Shop({
  token,
  prompt,
  demo,
  exit,
}: {
  token: string;
  prompt: string;
  demo: boolean;
  exit: (reason?: string) => void;
}) {
  const api = client(token);
  const [p, profile] = useState<Profile>();
  const [addresses, address] = useState<Address[]>([]);
  const [cart, setCart] = useState<Cart>();
  const [previous, remember] = useState<Cart>();
  const [uncertain, checkOrders] = useState(false);
  const [orders, history] = useState<Order[]>([]);
  const [review, preview] = useState<Review>();
  const [chatReview, source] = useState(false);
  const [panel, open] = useState("");
  const [busy, loading] = useState(false);
  const [approvalAttempt, setApprovalAttempt] = useState(false);
  const [error, report] = useState("");
  const [query, search] = useState("");
  const [results, show] = useState<Results>();
  const [venue, menu] = useState<Restaurant>();
  const [draft, write] = useState("");
  const [turns, log] = useState<Turn[]>([]);
  const locked = useRef(false);
  const retryCatalog = useRef<(() => Promise<void>) | undefined>(undefined);
  const last = useRef<Cart | undefined>(undefined);
  const bottom = useRef<HTMLDivElement>(null);
  const [browse, tab] = useState(false);
  function commit(c: Cart) {
    const old = last.current;
    if (old && old.revision !== c.revision) {
      remember(old.items.length || c.items.length ? old : undefined);
      preview((r) => (r?.revision === c.revision ? r : undefined));
    }
    last.current = c;
    setCart(c);
  }
  function fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      exit("Session expired. Sign in again to reload your cart and orders.");
      return;
    }
    report(
      e instanceof TypeError || e instanceof DOMException
        ? "Connection interrupted. Refresh the cart and check orders before retrying."
        : e instanceof Error
          ? e.message
          : "Unable to connect. Refresh and check your orders.",
    );
  }
  async function run(action: () => Promise<void>, reconcile = false) {
    if (locked.current) return;
    locked.current = true;
    retryCatalog.current = undefined;
    loading(true);
    setApprovalAttempt(false);
    report("");
    try {
      await action();
    } catch (e) {
      fail(e);
      if (reconcile) {
        preview(undefined);
        try {
          await sync();
        } catch {
          report(
            "Connection lost. Refresh cart and orders before trying again.",
          );
        }
      }
    } finally {
      locked.current = false;
      loading(false);
    }
  }
  async function sync() {
    const [c, h] = await Promise.all([
      api.json<Cart>("cart"),
      api.json<{ orders: Order[] }>("orders"),
    ]);
    commit(c);
    history(h.orders);
    checkOrders(false);
  }
  async function boot() {
    const user = await api.json<Profile>("profile");
    const a = await api.json<{ addresses: Address[] }>("addresses");
    profile(user);
    address(a.addresses);
    await sync();
  }
  useEffect(() => {
    run(async () => {
      await boot();
      if (prompt) await chat({ message: prompt });
      else if (demo) open("Delivery point");
    }, true);
  }, []);
  useEffect(() => {
    function refresh() {
      if (
        !locked.current &&
        last.current &&
        document.visibilityState === "visible"
      )
        run(sync);
    }
    const id = setInterval(() => {
      if (orders.some((o) => !["CANCELLED", "DELIVERED"].includes(o.status)))
        refresh();
    }, 5000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, [orders]);
  useEffect(() => {
    if (turns.length && !browse) {
      const area = bottom.current?.parentElement;
      const turn = area?.querySelector("[aria-live] > section:last-child");
      if (area && turn)
        area.scrollTop +=
          turn.getBoundingClientRect().top - area.getBoundingClientRect().top;
    }
  }, [turns, browse]);
  function bill(r: Review, fromChat: boolean) {
    preview(r);
    source(fromChat);
    open("Review order");
  }
  async function chat(input: ChatInput) {
    preview(undefined);
    tab(false);
    // A message can change session filters even if its response is interrupted.
    if ("message" in input) {
      show(undefined);
      menu(undefined);
    }
    const turn: Turn = {
      question: "message" in input ? input.message : "Approved this bill",
      text: "",
      tools: [],
    };
    log((rows) => [...rows, turn]);
    let failed = false;
    try {
      await api.chat(input, (event, data) => {
        switch (event) {
          case "text":
            turn.text += (data as Events["text"]).text;
            break;
          case "tool_started":
            turn.tools.push({
              name: (data as Events["tool_started"]).name,
              start: performance.now(),
            });
            break;
          case "tool_finished": {
            const d = data as Events["tool_finished"];
            const tool = turn.tools.find((t) => t.name === d.name && !t.result);
            if (tool)
              tool.result =
                (d.ok ? "Completed" : "Rejected") +
                " · " +
                Math.round(performance.now() - tool.start) +
                " ms";
            break;
          }
          case "cart_updated":
            commit(data as Cart);
            break;
          case "review_required":
            bill(data as Review, true);
            break;
          case "order_updated": {
            const order = data as Order;
            history((rows) => [
              order,
              ...rows.filter((o) => o.order_id !== order.order_id),
            ]);
            open("Orders");
            break;
          }
          case "error":
            failed = true;
            report((data as Events["error"]).error.message);
            break;
          case "done":
            turn.mode = (data as Events["done"]).mode;
        }
        log((rows) => [...rows.slice(0, -1), { ...turn }]);
      });
      if (!failed && "message" in input)
        write((current) => (current === input.message ? "" : current));
    } finally {
      await sync();
    }
  }
  function ask(message: string) {
    if (!locked.current && message.trim()) {
      write(message);
      run(() => chat({ message }), true);
    }
  }
  // Only read-only catalog requests can be replayed by Refresh.
  function loadCatalog(read: () => Promise<void>) {
    run(async () => {
      try {
        await read();
      } catch (error) {
        retryCatalog.current = read;
        throw error;
      }
    });
  }
  async function discover(q: string, cursor?: string) {
    const data = await api.json<Results>(
      "restaurants?" +
        new URLSearchParams({
          ...(q ? { query: q } : {}),
          ...(cursor ? { cursor } : {}),
        }),
    );
    menu(undefined);
    show(
      cursor
        ? {
            ...data,
            restaurants: [...results!.restaurants, ...data.restaurants],
          }
        : data,
    );
  }
  function edit(e: Edit) {
    preview(undefined);
    run(
      async () =>
        commit(
          await api.json<Cart>(
            "cart/items/" + encodeURIComponent(e.dish_id!),
            {
              ...e,
              expected_revision: cart!.revision,
              request_id: crypto.randomUUID(),
            },
            "PATCH",
          ),
        ),
      true,
    );
  }
  function checkout() {
    if (uncertain) {
      open("Orders");
      run(sync);
      return;
    }
    run(
      async () =>
        bill(
          await api.json<Review>("orders/preview", {
            expected_revision: cart!.revision,
          }),
          false,
        ),
      true,
    );
  }
  function approve() {
    if (!review || !validReview(review, cart!.revision) || locked.current)
      return;
    preview(undefined);
    open("Submitting approval");
    checkOrders(true);
    run(async () => {
      setApprovalAttempt(true);
      if (chatReview) return chat({ approve: review.confirmation_id });
      const result = await api.json<Tools["place_order"][1]>("orders", {
        confirmation_id: review.confirmation_id,
        request_id: crypto.randomUUID(),
      });
      if ("confirmation_id" in result) {
        checkOrders(false);
        return bill(result, false);
      }
      history((rows) => [result, ...rows]);
      open("Orders");
      await sync();
    }, true).finally(() => {
      open((current) => (current === "Submitting approval" ? "" : current));
    });
  }
  const active = addresses.find((a) => a.city === p?.city);
  const basket = cart && p && (
    <Basket
      c={cart}
      p={p}
      previous={previous}
      edit={edit}
      review={checkout}
      name={results?.restaurants.find((r) => r.id === cart.restaurant_id)?.name}
    />
  );
  const warning = (error || (uncertain && !busy)) && (
    <div role="alert">
      {error || "Check orders before trying again."}
      {error && approvalAttempt && !busy ? (
        <p>
          Check Orders first. If the order is missing, review your cart again.
        </p>
      ) : null}
      <button
        onClick={() => {
          if (browse && !panel && retryCatalog.current)
            loadCatalog(retryCatalog.current);
          else run(boot);
        }}
      >
        Refresh
      </button>
    </div>
  );
  const links = (
    <>
      <button
        aria-label="Orders"
        onClick={() => {
          open("Orders");
          run(sync);
        }}
      >
        <ReceiptText />
        <span>Orders</span>
      </button>
      <button aria-label="Connect MCP" onClick={() => open("Connect MCP")}>
        <Plug />
        <span>Connect MCP</span>
      </button>
      <button
        className="outline"
        aria-label="Profile"
        onClick={() => open("Profile")}
      >
        <User />
      </button>
    </>
  );
  return (
    <>
      <header>
        <nav>
          <Logo />
          <button className="place" onClick={() => open("Delivery point")}>
            <MapPin />
            {p?.city}
          </button>
          <div className="push row">{links}</div>
        </nav>
      </header>
      <main className="shop" aria-busy={busy}>
        <section className="conversation">
          <div className="tabs">
            <button aria-pressed={!browse} onClick={() => tab(false)}>
              <Sparkles />
              Ask Genie
            </button>
            <button
              aria-pressed={browse}
              disabled={busy}
              onClick={() => {
                tab(true);
                if (!results) loadCatalog(() => discover(query));
              }}
            >
              <Search />
              Browse
            </button>
            {demo && <small>Demo</small>}
          </div>
          {!panel && warning}
          <div className="scroll" key={String(browse)}>
            {!p || !cart ? (
              <p role="status">Loading your preferences…</p>
            ) : browse ? (
              <>
                <form
                  className="bar"
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadCatalog(() => discover(query));
                  }}
                >
                  <input
                    aria-label="Search restaurants and dishes"
                    placeholder="Restaurant or dish"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <button aria-label="Search">
                    <Search />
                  </button>
                </form>
                {venue ? (
                  <>
                    <button className="link" onClick={() => menu(undefined)}>
                      ← Restaurants
                    </button>
                    <h2>{venue.name}</h2>
                    <p>
                      {venue.cuisine} · ★ {venue.rating} ·{" "}
                      {venue.is_open ? "Open" : "Closed"}
                    </p>
                    <div className="grid">
                      {venue.dishes.map((d) => (
                        <DishCard
                          key={d.id}
                          d={d}
                          r={venue}
                          c={cart}
                          edit={edit}
                        />
                      ))}
                    </div>
                    {!venue.dishes.length && (
                      <p>No matching menu items. Try another restaurant.</p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="grid">
                      {results?.restaurants.map((r) => (
                        <Venue
                          key={r.id}
                          r={r}
                          menu={() =>
                            loadCatalog(async () => {
                              const { dishes } = await api.json<
                                Tools["get_menu"][1]
                              >("restaurants/" + r.id + "/menu");
                              menu({ ...r, dishes });
                            })
                          }
                        />
                      ))}
                    </div>
                    {results?.next_cursor && (
                      <button
                        onClick={() =>
                          loadCatalog(() =>
                            discover(query, results.next_cursor!),
                          )
                        }
                      >
                        More restaurants
                      </button>
                    )}
                    {results && !results.restaurants.length && (
                      <p>
                        No matches in {p.city} for this search and profile. Try
                        a broader search.
                      </p>
                    )}
                  </>
                )}
              </>
            ) : !turns.length ? (
              <div className="intro">
                <img src="/biryani.webp" alt="Paneer rice illustration" />
                <h2>What are you hungry for?</h2>
                <Suggestions ask={ask} />
              </div>
            ) : (
              <div aria-live="polite">
                {turns.map((t, i) => (
                  <section key={i}>
                    <p className="question">{t.question}</p>
                    <b className="eyebrow">
                      <Sparkles /> Genie{" "}
                      {t.mode === "limited"
                        ? " · Limited mode"
                        : t.mode === "gemini"
                          ? " · Gemini"
                          : ""}
                    </b>
                    {t.tools.map((tool, j) => (
                      <details key={j}>
                        <summary>
                          {tool.name.replaceAll("_", " ")} ·{" "}
                          {tool.result ||
                            (t.mode || !busy ? "Interrupted" : "Running")}
                        </summary>
                        MCP · {tool.name} · Client timing
                      </details>
                    ))}
                    <ResponseText
                      text={t.text}
                      ask={
                        i === turns.length - 1 && t.mode && !busy
                          ? ask
                          : undefined
                      }
                    />
                  </section>
                ))}
              </div>
            )}
            <div ref={bottom} />
          </div>
          {busy && <small role="status">Updating…</small>}
          <button className="mobile dark" onClick={() => open("Cart")}>
            <ShoppingBag /> Your cart · ₹{cart?.total ?? 0}
          </button>
          <form
            className="bar"
            onSubmit={(e) => {
              e.preventDefault();
              ask(draft);
            }}
          >
            <Sparkles />
            <input
              aria-label="Message Genie"
              disabled={!!panel}
              maxLength={500}
              placeholder="Ask Genie for a meal…"
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
            <button
              disabled={busy || !draft.trim()}
              className="primary"
              aria-label="Send"
            >
              <ArrowUp />
            </button>
          </form>
        </section>
        <aside>{basket}</aside>
      </main>
      {panel && (
        <Sheet
          key={panel}
          title={panel}
          close={() => {
            open("");
            preview(undefined);
          }}
        >
          {warning}
          {panel === "Submitting approval" && (
            <p role="status">
              Waiting for the result. If you close this window, check Orders
              before trying again.
            </p>
          )}
          <div inert={busy}>
            {panel === "Cart" && basket}
            {panel === "Connect MCP" && <Connect />}
            {panel === "Orders" &&
              (orders.length ? (
                orders.map((o) => (
                  <Receipt
                    key={o.order_id}
                    o={o}
                    cancel={() => {
                      if (confirm("Cancel order " + o.order_id + "?"))
                        run(async () => {
                          await api.json(
                            "orders/" +
                              encodeURIComponent(o.order_id) +
                              "/cancel",
                            {},
                          );
                          await sync();
                        }, true);
                    }}
                  />
                ))
              ) : busy ? (
                <p role="status">Loading orders…</p>
              ) : (
                !error && <p>No orders yet.</p>
              ))}
            {panel === "Review order" &&
              (review && cart ? (
                <Checkout
                  key={review.confirmation_id}
                  r={review}
                  c={cart}
                  approve={approve}
                  refresh={checkout}
                />
              ) : (
                <>
                  <p role="status">
                    Bill changed. Check the updated total before approving.
                  </p>
                  <button onClick={checkout}>Review again</button>
                </>
              ))}
            {p && (panel === "Profile" || panel === "Delivery point") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  preview(undefined);
                  run(async () => {
                    if (panel === "Profile") {
                      await api.json("profile", settings(data), "PATCH");
                    } else
                      await api.json("addresses", {
                        city: p.city,
                        label: data.get("label"),
                        lat: Number(data.get("lat")),
                        lng: Number(data.get("lng")),
                      });
                    show(undefined);
                    menu(undefined);
                    tab(false);
                    open("");
                    await boot();
                  });
                }}
              >
                {panel === "Profile" ? (
                  <Preferences p={p} />
                ) : (
                  <>
                    <p>{p.city} · Simulated delivery</p>
                    {!active && (
                      <p>
                        Using the simulated city centre. Save a different point
                        below.
                      </p>
                    )}
                    <Destination
                      address={
                        active ??
                        (demo && p.city === "Bengaluru"
                          ? {
                              id: "",
                              label: "Demo delivery",
                              city: p.city,
                              lat: 12.95113,
                              lng: 77.65974,
                            }
                          : undefined)
                      }
                    />
                  </>
                )}
                <button className="primary">Save changes</button>
                {!active && panel === "Delivery point" && (
                  <button type="button" onClick={() => open("")}>
                    Use city centre
                  </button>
                )}
                {panel === "Profile" && (
                  <button
                    type="button"
                    onClick={() =>
                      run(async () => {
                        await api.json("auth/logout", {});
                        exit();
                      })
                    }
                  >
                    Sign out
                  </button>
                )}
              </form>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
