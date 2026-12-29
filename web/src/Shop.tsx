import {
  Meals,
  MealPrompts,
  parsePlans,
  compatible,
  mealEdit,
  type Plans,
} from "./Meals.js";
import { Voice } from "./Voice.js";
import { FollowUp } from "./FollowUp.js";
import { Mic, Utensils, MessageCircle } from "lucide-react";
import type { MealSuggestion } from "../../shared/contracts/index.js";
import { ContextBar, Refine, Settings } from "./Discovery.js";
import { ResponseText, Options, menuChoice } from "./Recommendations.js";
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
  SearchContext,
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
import { Basket, Venue, DishCard, Checkout, Orders } from "./Commerce.js";

type Turn = {
  interrupted?: boolean;
  meal?: boolean;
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
  const [ordersChecked, checked] = useState<Date>();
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
  const [plans, setPlans] = useState<Plans>();
  const [recoverMeal, needRecovery] = useState(false);
  const recoveryButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (recoverMeal && !busy) recoveryButton.current?.focus();
  }, [recoverMeal, busy]);
  const locked = useRef(false);
  const retryCatalog = useRef<(() => Promise<void>) | undefined>(undefined);
  const last = useRef<Cart | undefined>(undefined);
  const bottom = useRef<HTMLDivElement>(null);
  const [browse, tab] = useState(false);

  const latest = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLInputElement>(null);
  const [context, setContext] = useState<SearchContext | null>();
  const [current, setCurrent] = useState(false);
  const generation = useRef(0);
  const previousContext = useRef<SearchContext | undefined>(undefined);
  const newTurn = useRef(false);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function endSession(reason?: string) {
    generation.current++;
    exit(reason);
  }
  function invalidate() {
    setPlans(undefined);
    open((name) => (name === "Compare meals" ? "" : name));
    setCurrent(false);
    show(undefined);
    menu(undefined);
    preview(undefined);
    retryCatalog.current = undefined;
  }
  // One read per operation, including any reconciliation. Search limits
  // can change without a new cart revision, so order reads by generation.
  async function readContext(ticket: number, fromChat: boolean) {
    try {
      const next = await api.json<SearchContext>("search-context");
      if (ticket !== generation.current) return;
      if (next.cart_revision !== last.current?.revision)
        throw Error("Cart changed");
      const old = previousContext.current;
      if (
        old &&
        (JSON.stringify(old.profile) !== JSON.stringify(next.profile) ||
          (!fromChat &&
            (JSON.stringify(old.effective) !== JSON.stringify(next.effective) ||
              JSON.stringify(old.temporary) !==
                JSON.stringify(next.temporary))))
      ) {
        invalidate();
        if (fromChat) fromChat = false;
      }
      previousContext.current = next;
      profile(next.profile);
      setContext(next);
      if (fromChat) setCurrent(true);
    } catch (e) {
      if (ticket !== generation.current) return;
      if (e instanceof ApiError && e.status === 401) return fail(e);
      invalidate();
      setContext(null);
    }
  }
  function draftMessage(message: string) {
    tab(false);
    write(message);
    composer.current?.focus();
  }
  function commit(c: Cart) {
    const old = last.current;
    if (old && old.revision !== c.revision) {
      setPlans(undefined);
      open((name) => (name === "Compare meals" ? "" : name));
      setCurrent(false);
      show(undefined);
      menu(undefined);
      remember(old.items.length || c.items.length ? old : undefined);
      preview((r) => (r?.revision === c.revision ? r : undefined));
    }
    last.current = c;
    setCart(c);
  }
  function fail(e: unknown) {
    if (e instanceof ApiError && e.status === 401) {
      endSession(
        "Session expired. Sign in again to reload your cart and orders.",
      );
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
  async function run(
    action: () => Promise<void>,
    reconcile = false,
    kind: "update" | "catalog" | "poll" = "update",
  ) {
    if (locked.current) return;
    locked.current = true;
    newTurn.current = false;
    const ticket = kind === "catalog" ? undefined : ++generation.current;
    if (kind === "update") setContext(undefined);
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
        } catch (syncError) {
          if (syncError instanceof ApiError && syncError.status === 401)
            return fail(syncError);
          report(
            "Connection lost. Refresh cart and orders before trying again.",
          );
        }
      }
    } finally {
      if (ticket !== undefined && ticket === generation.current && last.current)
        void readContext(ticket, newTurn.current);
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
    checked(new Date());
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
        run(sync, false, "poll");
    }
    // Only refresh active deliveries while visible. Preserve recovery errors
    // until the user explicitly retries. Never replay a cancellation.
    const tracking =
      panel === "Orders" &&
      !error &&
      !uncertain &&
      orders.some((o) => !["CANCELLED", "DELIVERED"].includes(o.status));
    const id = tracking ? setInterval(refresh, 5000) : undefined;
    if (panel === "Orders" && !tracking) return;
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, [orders, panel, error, uncertain]);
  useEffect(() => {
    if (turns.length && !browse) {
      const area = bottom.current?.parentElement;
      const turn = area?.querySelector(".history > section:last-child");
      if (area && turn)
        area.scrollTop +=
          turn.getBoundingClientRect().top - area.getBoundingClientRect().top;
    }
  }, [turns.length, browse]);
  function bill(r: Review, fromChat: boolean) {
    preview(r);
    source(fromChat);
    open("Review order");
  }
  async function chat(input: ChatInput) {
    setPlans(undefined);
    let suggestions: Plans | null | undefined;
    const initialProfile = p;
    const initialCart = last.current;
    setCurrent(false);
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
          case "meal_suggestions":
            turn.meal = true;
            suggestions = suggestions === undefined ? parsePlans(data) : null;
            break;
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
    } finally {
      try {
        await sync();
      } catch (e) {
        failed = true;
        throw e;
      } finally {
        if (failed || !turn.mode)
          log((rows) => [...rows.slice(0, -1), { ...turn, interrupted: true }]);
      }
    }
    if (!failed && "message" in input) {
      if (turn.meal) {
        if (
          !suggestions ||
          !initialProfile ||
          !initialCart ||
          initialCart.items.length ||
          initialCart.revision !== suggestions.cart_revision ||
          last.current?.revision !== initialCart.revision ||
          last.current.items.length ||
          !["limited", "gemini"].includes(turn.mode ?? "")
        ) {
          report(
            "Meal details unavailable or cart changed. Refresh and ask again with an empty cart.",
          );
          return;
        }
        setPlans(suggestions);
      }
      newTurn.current = true;
      write((current) => (current === input.message ? "" : current));
    }
  }
  function fromPanel(message: string) {
    open("");
    draftMessage(message);
    requestAnimationFrame(() => composer.current?.focus());
  }
  const readyPlans =
    current && context && plans && cart && compatible(plans, cart, context)
      ? plans
      : undefined;
  function addMeal(meal: MealSuggestion) {
    if (
      !context ||
      !readyPlans?.meals.includes(meal) ||
      locked.current ||
      recoverMeal
    )
      return;
    invalidate();
    needRecovery(true);
    run(async () => {
      try {
        // Profile and session limits can change without any revision bump.
        const [fresh, activeCart] = await Promise.all([
          api.json<SearchContext>("search-context"),
          api.json<Cart>("cart"),
        ]);
        if (
          JSON.stringify(fresh) !== JSON.stringify(context) ||
          !compatible(readyPlans, activeCart, fresh)
        )
          throw new ApiError(409, "Meal context changed");
        await api.json<Cart>(
          "cart/meal",
          mealEdit(meal, readyPlans.cart_revision),
        );
        await sync();
        needRecovery(false);
        open("Cart");
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) throw e;
        const status = e instanceof ApiError ? e.status : 0;
        report(
          status === 404
            ? "Meal unavailable. Refresh and ask for current dishes."
            : status === 409
              ? "Cart, meal or settings changed. Refresh and ask for new options."
              : status === 422
                ? "Meal rejected. Check your budget and restrictions before asking again."
                : "Meal update uncertain. Check the cart and orders before trying again.",
        );
        try {
          await sync();
          if (last.current?.items.length) open("Cart");
        } catch (syncError) {
          if (syncError instanceof ApiError && syncError.status === 401)
            throw syncError;
          report(
            "Connection lost. Refresh cart and orders before trying again.",
          );
        }
      }
    });
  }
  function ask(message: string) {
    if (!locked.current && !recoverMeal && message.trim()) {
      composer.current?.focus();
      write(message);
      run(() => chat({ message }), true);
    }
  }
  // Only read-only catalog requests can be replayed by Refresh.
  function loadCatalog(read: () => Promise<void>) {
    run(
      async () => {
        try {
          await read();
        } catch (error) {
          retryCatalog.current = read;
          throw error;
        }
      },
      false,
      "catalog",
    );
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
  async function readMenu(r: Restaurant) {
    const { dishes } = await api.json<Tools["get_menu"][1]>(
      "restaurants/" + r.id + "/menu",
    );
    menu({ ...r, dishes });
  }
  function edit(e: Edit) {
    if (recoverMeal) return;
    setPlans(undefined);
    preview(undefined);
    run(async () => {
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
      );
      if (venue) await readMenu(venue);
    }, true);
  }
  function checkout() {
    if (recoverMeal) return;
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
  const warning = (error || (recoverMeal && !busy) || (uncertain && !busy)) && (
    <div role="alert">
      {error ||
        (recoverMeal
          ? "Refresh cart and orders before continuing."
          : "Check orders before trying again.")}
      {error && approvalAttempt && !busy ? (
        <p>
          Check Orders first. If the order is missing, review your cart again.
        </p>
      ) : null}
      <button
        ref={recoveryButton}
        disabled={busy}
        onClick={() => {
          if (recoverMeal)
            run(async () => {
              await boot();
              needRecovery(false);
            });
          else if (browse && !panel && retryCatalog.current)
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
      <main
        className="shop"
        aria-busy={busy || (!!cart && context === undefined)}
      >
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
          {cart && (
            <ContextBar
              context={context}
              total={cart.total}
              busy={busy}
              open={() => open("Search settings")}
              retry={() => run(boot)}
            />
          )}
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
                    <button
                      className="link"
                      onClick={() => {
                        menu(undefined);
                        if (!results) loadCatalog(() => discover(query));
                      }}
                    >
                      ← Restaurants
                    </button>
                    <h2>{venue.name}</h2>
                    <p>
                      {venue.cuisine} · ★ {venue.rating} ·{" "}
                      {venue.is_open ? "Open" : "Closed"}
                    </p>
                    {context &&
                      venue.dishes.length > 0 &&
                      !venue.dishes.some(
                        (d) => d.eligible && venue.is_open,
                      ) && (
                        <p>
                          No available dishes fit here. Try another restaurant
                          with the same filters.
                        </p>
                      )}
                    {context && (
                      <Options
                        key={venue.id + ":" + cart.revision}
                        choices={venue.dishes
                          .filter((d) => d.eligible && venue.is_open)
                          .map(menuChoice)}
                      >
                        {(choice, toggle) => (
                          <DishCard
                            key={choice.id}
                            d={venue.dishes.find((d) => d.id === choice.id)!}
                            r={venue}
                            c={cart}
                            edit={edit}
                            toggle={toggle}
                          />
                        )}
                      </Options>
                    )}
                    {context && (
                      <div className="grid">
                        {venue.dishes
                          .filter((d) => !d.eligible || !venue.is_open)
                          .map((d) => (
                            <DishCard
                              key={d.id}
                              d={d}
                              r={venue}
                              c={cart}
                              edit={edit}
                            />
                          ))}
                      </div>
                    )}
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
                          menu={() => loadCatalog(() => readMenu(r))}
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
                      <div className="empty">
                        <h3>No matches in {p.city}</h3>
                        <p>
                          Try a different dish or restaurant. Your restrictions
                          stay in place.
                        </p>
                        <button
                          className="outline wide"
                          onClick={() => {
                            search("");
                            loadCatalog(() => discover(""));
                          }}
                        >
                          Browse all with my filters
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            ) : !turns.length ? (
              <div className="intro">
                <img src="/biryani.webp" alt="Paneer rice illustration" />
                <h2>What are you hungry for?</h2>
                <Suggestions ask={draftMessage} />
              </div>
            ) : (
              <div className="history">
                {turns.map((t, i) => (
                  <section key={i}>
                    <p className="question">{t.question}</p>
                    <h3
                      className="eyebrow"
                      tabIndex={-1}
                      ref={i === turns.length - 1 ? latest : undefined}
                    >
                      <Sparkles aria-hidden /> Genie{" "}
                      {t.mode === "limited"
                        ? " · Limited mode"
                        : t.mode === "gemini"
                          ? " · Gemini"
                          : ""}
                    </h3>
                    {t.interrupted && (
                      <p className="interrupted">
                        Reply incomplete. Check your cart and Orders before
                        trying again.
                      </p>
                    )}
                    {t.tools.map((tool, j) => (
                      <details key={j}>
                        <summary>
                          {tool.name.replaceAll("_", " ")} ·{" "}
                          {tool.result ||
                            (t.interrupted || t.mode || !busy
                              ? "Interrupted"
                              : "Running")}
                        </summary>
                        MCP · {tool.name} · Client timing
                      </details>
                    ))}
                    {t.meal ? (
                      <div className="message">
                        <p>{t.text}</p>
                        {i === turns.length - 1 && readyPlans && context && (
                          <Meals
                            plans={readyPlans}
                            add={addMeal}
                            draft={draftMessage}
                            budget={context.effective.budget}
                            compare={() => open("Compare meals")}
                          />
                        )}
                      </div>
                    ) : (
                      <ResponseText
                        text={t.text}
                        historical={
                          i < turns.length - 1 ||
                          (!!t.mode && !current && context !== undefined) ||
                          (!busy && !t.mode)
                        }
                        ask={
                          i === turns.length - 1 && t.mode && context && current
                            ? ask
                            : undefined
                        }
                      />
                    )}
                    {i === turns.length - 1 &&
                      current &&
                      context &&
                      (!busy || panel === "Orders") &&
                      !t.meal &&
                      !t.interrupted &&
                      t.mode && (
                        <FollowUp
                          text={t.text}
                          question={t.question}
                          draft={draft}
                          edit={draftMessage}
                          open={(name) => {
                            open(name);
                            if (name === "Orders") run(sync, false, "poll");
                          }}
                        />
                      )}
                  </section>
                ))}
              </div>
            )}
            {!browse && context && cart && (
              <Refine
                context={context}
                total={cart.total}
                draft={draftMessage}
              />
            )}
            <div ref={bottom} />
          </div>
          {!browse && (
            <div className="mealTools">
              <button disabled={busy} onClick={() => open("Plan a meal")}>
                <Utensils aria-hidden />
                Plan a meal
              </button>
              <button disabled={busy} onClick={() => open("Voice draft")}>
                <Mic aria-hidden />
                Voice draft
              </button>
            </div>
          )}
          <span role="status" className="srOnly">
            {!busy && current && context
              ? "Genie replied. Use Go to latest reply to read it and check active filters before choosing."
              : ""}
          </span>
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
            {!browse && turns.length ? (
              <button
                type="button"
                title="Go to latest reply"
                aria-label="Go to latest reply"
                className="link"
                onClick={() => latest.current?.focus()}
              >
                <MessageCircle aria-hidden />
              </button>
            ) : (
              <Sparkles aria-hidden />
            )}
            {/* showModal makes the background inert. Disabling the composer
                here would blur it before Sheet captures the return target. */}
            <input
              ref={composer}
              aria-label="Message Genie"
              maxLength={500}
              placeholder="Ask Genie for a meal…"
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
            <button
              disabled={busy || recoverMeal || !draft.trim()}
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
          <div inert={busy && panel !== "Orders"}>
            {panel === "Plan a meal" && <MealPrompts draft={fromPanel} />}
            {panel === "Voice draft" && (
              <Voice draft={fromPanel} cancel={() => open("")} />
            )}
            {panel === "Compare meals" && readyPlans && context && (
              <Meals
                plans={readyPlans}
                add={addMeal}
                draft={fromPanel}
                budget={context.effective.budget}
              />
            )}
            {panel === "Search settings" &&
              (cart && context ? (
                <Settings
                  context={context}
                  total={cart.total}
                  busy={busy}
                  reset={() => {
                    open("");
                    run(() => chat({ message: "reset search" }), true);
                  }}
                />
              ) : context === null ? (
                <button onClick={() => run(boot)}>Retry settings</button>
              ) : (
                <p>Checking settings…</p>
              ))}
            {panel === "Cart" && basket}
            {panel === "Connect MCP" && <Connect />}
            {panel === "Orders" && (
              <Orders
                orders={orders}
                checked={ordersChecked}
                busy={busy}
                failed={!!error}
                refresh={() => run(sync, false, "poll")}
                cancel={(o) =>
                  run(async () => {
                    const result = await api.json<Tools["cancel_order"][1]>(
                      "orders/" + encodeURIComponent(o.order_id) + "/cancel",
                      {},
                    );
                    history((rows) =>
                      rows.map((row) =>
                        row.order_id === result.order_id ? result : row,
                      ),
                    );
                    await sync();
                  }, true)
                }
              />
            )}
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
                  {context === null ? (
                    <button onClick={() => run(boot)}>Retry settings</button>
                  ) : (
                    <button onClick={checkout}>Review again</button>
                  )}
                </>
              ))}
            {p && (panel === "Profile" || panel === "Delivery point") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  invalidate();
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
                        endSession();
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
