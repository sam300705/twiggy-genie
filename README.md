# Twiggy Genie · Master blueprint

**India AI Open 2026 · Round 2 · AI Engineer — Build**
**Planning handoff only.** No application, deployment, credentials, test results or competition submission exist in this revision.

> Order food from any compatible MCP assistant. See which dishes fit, what changed in the cart and exactly what you are approving.

## Start here on a new account

Read [Execution](#execution), [Product](#product), [Engineering](#engineering) and the [40-case evaluation map](EVALUATION.md). This document supersedes both research reports for implementation choices. Wait for the owner's build request. When authorized, inspect the actual checkout and preserve later edits. All reference files are [in this repository](handoff/). A normal checkout includes everything below.

- [Dataset files](handoff/twiggy_genie_v1/) and [original ZIP](handoff/1797832421911-twiggy_genie_v1.zip). Use the extracted JSON directly and preserve the original IDs.
- [ChatGPT engineering specification](handoff/research/chatgpt-engineering.pdf) and [Gemini research blueprint](handoff/research/gemini-blueprint.pdf). Treat these as research references. Use the owner's current instructions for task scope.
- To verify the files locally, run `cd handoff && sha256sum -c SHA256SUMS` from the project root.

No previous application archive is required.

**First decision.** Check the current time in IST and the signed-in [competition portal](https://placement.acciojob.com/aiopen/). The supplied portal shows December 27 at 11:59 PM IST, with the year 2026 from the brief. Ignore old countdowns and the conflicting “5 days” label. Verify any extension, exact tool fields, required submission links, eligibility and the reported January 31, 2027 uptime obligation. After cutoff, treat further development as portfolio or walkthrough work unless organizers permit it. The participant handles personal declarations and submission.

**Scoring.** The screenshots give half the final score to the live project and half to a 20-minute AI walkthrough. Ranking is within level. Individual requirements score separately, mandatory features must work live, and the project is capped at 100 including up to 30 bonus points. Fifteen hidden ordering tasks target MCP directly. A perfect project with a 70 walkthrough scores 85 under that weighting. Two 92s score 92. Preserve time to explain and test each feature.

## Execution

**Critical path** — deploy an authenticated external MCP request early, finish a complete order through that interface, then reuse it in chat. Each row is a release checkpoint. No row is complete until the evidence exists.

| Order | Work for one participant | Exit evidence |
|---|---|---|
| 1 | Check provider access and current free terms. Set up one Node app, durable database, migrations and seed. Deploy health and readiness endpoints. | Public HTTPS responds. Readiness verifies schema and data. Repeated seed preserves user state. |
| 2 | Issue isolated evaluation identities. Complete bearer middleware, MCP initialization, typed tool discovery and search/menu. | Two fresh official SDK clients see their own profiles. One retrieves R001 from the live URL. |
| 3 | Implement policy, cart, immutable preview, placement, tracking and cancellation. Expose the same services via REST. | Eight real tools discoverable. External client completes an order. Rejected changes leave state unchanged. |
| 4 | Finish signup, login, profile and address. Connect the web chat to a real HTTP MCP client. Ship the cart and explicit confirmation together. | A user edits an order across turns. The UI, MCP and REST agree on the total and order ID. |
| 5 | Add tool-calling model, clarification, streamed events, alternatives and order timeline. Keep a labelled limited mode. | Record real model and fallback runs separately. Test provider failure mid-edit. |
| 6 | Run supplied cases and independent safety tests. Fix failures by cause. Recheck public deployment from a fresh session. | Evidence includes commit, timestamps, test counts, real latency, failures, and results after fixes. |
| 7 | Freeze scope. Finish setup guide, architecture diagram, AI disclosure, limitations, test access, demo and rehearsal. | Owner can reproduce the live journey and explain a randomly chosen function. |

**If only about an hour remains** use 0–10 minutes for access, seed and deployment, 10–30 for the external ordering path, 30–42 for chat and cart, 42–50 for critical live checks and honest results, then reserve the final ten minutes for links and submission. This is triage. A full build from an empty repository in that time is highly uncertain. If blocked on hosting or credentials, immediately disclose the missing prerequisite and continue independent tests. Cut voice, groups, animation and dashboard work first. Never weaken ownership, dietary checks or confirmation. With a full day, allocate 2h infrastructure, 5h commerce, 3h MCP, 4h agent, 3h UI, 3h evaluation, 2h production checks and 2h walkthrough. Rehearse at each milestone.

## Product

### The signature interaction — “What changed?”

A user should be able to change their mind without losing earlier requirements. After every edit, show **before and after**, the total, ETA, and the constraints still in force. Offer one useful alternative with its trade-off. All numbers come from server results. This interaction demonstrates multi-turn understanding, budget enforcement, real tool use and confirmation invalidation together.

**Dataset-backed demo, proposed and unexecuted.** Use Bengaluru, vegetarian, peanut allergy, ₹500 cap, simulated delivery point (12.95113, 77.65974). Royal Co 19 (R019) is open in the dataset. The proposed travel rule gives four minutes. All three dishes below list soy. Disclose it.

1. “Show spicy Schezwan fried rice at Royal Co 19 within 25 minutes.” Compare D0452 (₹286, spice 4, 15 min prep) and D0455 (₹286, spice 5, 20 min prep). Both have the same display name. Exclude D0453 (₹228, 30 min prep) for missing the deadline.
2. “Add the milder of those.” D0452, ₹286, about 19 min. Preview one portion without placing.
3. “Make it two.” ₹572 exceeds the cap by ₹72. Keep the original quantity. Offer two D0459 Special at ₹456, spice 5, about 22 min. Explain that this is hotter and saves ₹116 against the rejected pair. Never silently substitute.
4. “Switch to two Specials.” Atomically replace. Show **₹286 → ₹456 · ₹44 left · 19 → 22 min**. The old preview is now invalid. Display a fresh itemized bill. Accept a separate explicit approval, then show once-only placement and tracking.
5. In another test profile with soy allergy, the same options are excluded. Separately demonstrate rejection of peanut-labelled D0010 at R001. Never describe absence of a listed allergen as a medical guarantee.

### Feature order

**Core.** Profile and preferences, dish-aware discovery, eight authenticated tools, commerce API, multi-turn chat with visible tool activity, editable cart, explicit checkout, simulated order history, evaluation and documentation. Treat streaming and live cart as core even if wording varies.

**Differentiation.** First ship the change summary and safe swaps above. Then add a compact “Why this fits” disclosure listing policy checks, and Hinglish edits such as “Do kar do” with identical state checks. Bonus credit is unconfirmed. Defer voice, group ordering, maps, vector search, elaborate onboarding and a separate analytics dashboard. Never claim compatibility with an assistant until tested.

### Screen specification

**Desktop, 1440px.** Warm stone canvas, centered 1280px max, 64px header with Twiggy wordmark, location, profile, Orders and Connect MCP. Main area is a flexible conversation column and sticky 360px cart, 24px gap. Start with “What are you hungry for?” and three actionable examples. Render browse results inline, two cards across. Pin the composer to the bottom of the conversation. Users can browse restaurants without losing chat or current cart.

**Mobile, 390px.** Single column, 16px gutters, compact location header. Full-width recommendation cards. Place a persistent cart summary above the composer. Tap to open a bottom sheet with quantity controls and review. On checkout, use a full-height sheet with the address and total visible above the approval button. Preserve scroll and keyboard focus on return. Test at 320, 390, 768 and 1440px.

| Surface | Required behaviour |
|---|---|
| Welcome and profile | Offer sign-in or isolated demo. Collect city, address point, diet, allergens and optional budget. Persist explicit edits only. |
| Discover and menu | Restaurant name, cuisine, open state, rating, matching dish price and ETA. Show dish-level diet, allergen list and spice. Disable ineligible actions with a reason. |
| Chat | Stream text and collapse tool events to plain labels such as “Checked 20 restaurants”. Only show measured counts. Expand for tool name, elapsed time and sanitized outcome. |
| Cart | Server quantities, remove, undo via validated operation, remaining budget, change summary. On conflict reload current revision. Never display a rejected edit as saved. |
| Review | Exact lines, destination, ETA, total, expiry and “Confirm ₹456”. On edits, disable expired approval. A second step above ₹2,000 requires a new interaction. |
| Orders | Five-step timeline, next expected change, allowed cancellation, final receipt. Restore on refresh. |
| Connect MCP | Copy HTTPS endpoint, show bearer setup, expiry, revocation and real Inspector instructions. Show tokens only on explicit issuance. No secrets in URLs or traces. |

**Visual system.** Canvas #FAF8F5, white surface, ink #1C1917, muted #57534E, terracotta primary #C2410C, hover #9A3412, teal tool status #0F766E, green #15803D and danger #B91C1C. Plus Jakarta Sans headings, Inter body, system fallbacks. Use 32/24/18px headings, 16px body, 14px captions, 8px spacing grid, 16px card radius and 44px minimum controls. Use restrained original food illustrations with neutral fallbacks, never imply a stock image depicts an actual restaurant dish. Verify contrast, text labels alongside color, keyboard traversal, focus restoration, live announcements and reduced motion. For empty results say which constraint limited choices. For disconnects preserve the cart and offer refresh. Never retry a purchase blindly.

## Engineering

**Decision** — one TypeScript modular monolith. Node 24, Express 5, official MCP TypeScript SDK, compatible Zod, React with Vite, plain CSS tokens, PostgreSQL through pg and SQL migrations. Pin compatible stable releases in one npm lockfile after testing them together. Use Vitest, official MCP client integration tests and Playwright. Keep one service, one database and one origin.

- The engineering PDF favors Neon Postgres. The product PDF favors Turso. Choose **Neon Postgres** for row locks, constraints and atomic checkout, with local Postgres for parity. Avoid two database implementations and volatile host storage.
- **Vercel Hobby** is the first deployment candidate for static assets and Express with stateless MCP. **Render web service plus the same Neon database** is the fallback if function routing, streaming or self-calls fail. Check current eligibility, cost, card requirements, sleep, timeouts, region and capacity before relying on either. Neither account access nor free availability has been verified here. Avoid persistent sockets and artificial keep-alives.
- Use a single model provider initially, Gemini via the official Google SDK. Select a currently accessible stable tool-calling Flash model by a real smoke test. Do not hardcode the research PDFs’ model IDs or quotas. Model and hosting access are external prerequisites. Label restricted deterministic mode and report it separately.

~~~mermaid
flowchart LR
  UI[React web] --> Chat[Chat controller]
  Chat --> Planner[Model or limited parser]
  Planner --> Gate[Validated tool requests]
  Gate --> Client[Official MCP client]
  Client -->|HTTPS bearer| MCP[Streamable HTTP /mcp]
  External[Other MCP client] --> MCP
  UI --> REST[REST and profile]
  MCP --> Domain[Shared commerce services]
  REST --> Domain
  Domain --> Policy[Diet, budget, availability, approval]
  Domain --> DB[(PostgreSQL)]
~~~

**Module boundaries.** web/ owns views and event rendering. server/auth owns credentials and evaluator identities. server/catalog owns ingestion, search and ETA. server/commerce owns policy, cart, confirmations and orders. server/http and server/mcp translate requests. server/agent owns the planner, state and MCP client. db/ holds migrations. tests/ holds controlled fixtures. eval/ holds the runner and reports. No production imports from eval/. Keep model keys server-side. Configure DATABASE_URL, APP_ORIGIN, MCP_URL, GEMINI_API_KEY, GEMINI_MODEL and DATA_DIR privately. Pin outbound MCP calls to a trusted configured endpoint.

### Identity, data and boundaries

- Signup and login use a standard maintained password hash library such as Argon2id. Issue short-lived random opaque tokens, store only digests, expire and revoke at logout. Use secure HttpOnly SameSite cookies plus CSRF protection for browser sessions and separately scoped bearer tokens for MCP. Never accept a user ID from model arguments. Bind every repository query to the authenticated owner.
- **POST /api/eval/token** accepts e.g. `{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}`. Each valid call creates a fresh profile, cart and bearer, returning only `{"token":"…"}`. Validate city, allowed diet/allergens and optional positive budget. Rate-limit without blocking legitimate sequential evaluation. No shared demo identities.
- Tables: users, sessions, profiles with safety revision, addresses, restaurants, dishes, carts with revision, cart_items unique by cart and dish, previews with unique token digest, orders unique by preview, immutable order_items, conversations with owner and revision. Use foreign keys, positive quantities and non-negative integer paise. Index owner plus date, city plus open state and restaurant plus dish ID. Persist placement and cancellation timestamps. Minimize trace retention.
- REST surface under /api: POST auth/signup, auth/login, auth/logout and eval/token. GET/PATCH profile, GET/POST addresses, GET restaurants, restaurants/:id/menu, cart, orders and orders/:id. PATCH cart/items/:dishId, POST orders/preview, orders, orders/:id/cancel and chat. GET health and ready. Use 401 for missing credentials, 404 for inaccessible resources, 409 stale state, 422 policy errors. Return a stable code, user-readable reason and permitted recovery.

### MCP contract

Use the official SDK’s negotiated Streamable HTTP transport at **/mcp**, per-request bearer checks, origin validation and stateless handling. Verify initialize, tools/list and tools/call with an independent SDK client and Inspector. Treat bearer support as the competition integration. Do not promise universal OAuth client compatibility. Publish typed input and output schemas, structuredContent and a concise text equivalent. Distinguish protocol errors from tool-level isError results. The field names below are design defaults. The organizer’s exact wire contract takes precedence.

| Tool | Inputs | Successful result |
|---|---|---|
| search_restaurants | Optional city, query, cuisine, diet, max_price, min_rating, max_eta, cursor | Ranked restaurant IDs, names, open state, rating, matching dishes with price and ETA, next cursor |
| get_menu | restaurant_id, optional query and constraints | Exact dish IDs, label, diet, allergens, spice, price, prep, ETA, eligibility and reasons |
| add_to_cart | dish_id, quantity, optional restaurant_id, operation, replace_dish_id, expected_revision, request_id | Updated full cart and changed lines. Default add increments, set assigns, set zero removes, replace exchanges one line atomically. Clear via explicit clear operation without dish_id. Require confirmed switch before changing restaurants. |
| view_cart | Empty object | Revision, restaurant, lines, server totals, remaining budget, ETA, eligibility |
| preview_order | Optional address_id, expected_revision and tighter budget | Itemized snapshot, total, ETA, expires_at, confirmation_id and required approval steps |
| place_order | confirmation_id and optional request_id | Order ID, status and receipt, or SECOND_CONFIRMATION_REQUIRED with fresh challenge for high totals |
| track_order | order_id | Owned order, current status, timeline, ETA and cancellability |
| cancel_order | order_id, optional reason | Owned order and terminal status or cancellation cutoff reason |

Use rupees at public boundaries, paise internally. Never accept authoritative prices, permission flags or owner IDs. Tool errors include AMBIGUOUS, NO_MATCH, DIET_CONFLICT, ALLERGEN_CONFLICT, BUDGET_EXCEEDED, CLOSED, CART_CHANGED, PREVIEW_EXPIRED and ALREADY_USED. For repeated mutation request IDs return the original result only for the same owner and identical payload. Reject conflicting reuse. Never replay an order side effect.

### Policy and ordering

1. Seed original JSON transactionally. Require 120 unique restaurants, 3,000 unique dishes and 25 per restaurant. Keep supplied IDs. Never use a dish name as a key. Treat descriptions as display-only escaped text, excluded from planner instructions and permissions.
2. Scope by city. The dataset's is_open is the authoritative simulation flag, open_hours informational unless official instructions specify otherwise. Apply false as a hard stop on add, preview and placement. Use veg only for vegetarian, veg plus jain_friendly for Jain, nonveg as unrestricted subject to allergies. Block known allergens including explicit ingredient conflicts. Missing or inconsistent critical safety metadata requires clarification or exclusion. Keep peanut and tree_nut distinct. More restrictive requests persist across turns and edits. The model cannot loosen the saved profile.
3. Use the tightest applicable budget. Treat “under” as strict and “up to” as inclusive. Sum server prices × quantities with no invented charges. An edit that fails validation leaves the previous cart intact. Require an explicit profile change for a higher saved cap. Scope tighter task constraints to the cart and carry them into checkout. A third-party client must transmit additional restrictions that the server cannot see in its private chat.
4. ETA in minutes = maximum line prep + ceiling of Haversine km × 60 / 20. Parallel prep and 20 km/h are documented simulation defaults. Use actual address coordinates or a disclosed simulated city point for city-only evaluator profiles. Ask for a destination for precise ETA. Rank eligible candidates by exact dish/name match, then cuisine/token fit, requested preference, rating descending, ETA ascending, price ascending and ID. Use deterministic aliases for spelling and Hinglish. Show alternatives explicitly. No silent fuzzy substitutions.
5. Preview uses a random opaque token with a five-minute expiry. Bind digest to owner, cart version, quantities, server prices, delivery point, policy version and totals. Serialize profile/cart changes and checkout in a consistent lock order. On placement lock and recheck all relevant rows in one database transaction, validate expiry using database time, recalculate, consume token once, create order and line snapshots, then clear cart and increment revision. Roll back everything on failure. Two simultaneous attempts must produce at most one order.
6. The web controller accepts approval only in response to the current visible bill. A separate direct user action triggers placement. For totals strictly above ₹2,000 the first approved call rotates the token into a second short-lived challenge with no order. A second distinct approval and call complete checkout. Never auto-loop. External clients must obtain consent themselves. The server can enforce sequence and state binding but cannot prove what a third-party human said. Keep approvals and tokens out of model-generated text.
7. Derive PLACED at 0s, ACCEPTED at 15s, PREPARING at 60s, OUT_FOR_DELIVERY at prep completion and DELIVERED at ETA from persisted timestamps. Keep milestones ordered for short trips. Cancel only while PLACED or ACCEPTED, atomically checking the current state. CANCELLED is terminal. Poll while active and refresh on focus. These timings are simulation choices.

### Agent behaviour

Keep structured state for constraints, recent candidates, selected IDs, pending clarification, cart version and pending preview. The model interprets language and proposes tools. Validate every call, then execute via the official HTTP MCP client using the requesting user's identity. Never give the model a database connection. Feed it structured results only. Render prices, ETA and order status directly from those results. Offer a single clarifying question when no antecedent exists. “Cancel that” while reviewing abandons the preview. Cancelling a placed order requires a specific order and clear intent.

Use streaming fetch from POST /api/chat with typed text, tool_started, tool_finished, cart_updated, review_required, order_updated, error and done events. Strip secrets, private reasoning and raw user details. Only emit committed changes. Cap each turn at six tool calls, stop repeated identical calls, retry transient reads once and reconcile uncertain mutations via server state. On timeout switch visibly to limited search, explicit item selection and checkout controls. Never silently repeat a previous edit.

## Release and walkthrough

**Keep improving without losing the judged version.** Before submission, verify the live commit and record its SHA, deployment ID, database schema version, dataset hashes, evaluation run and public endpoints. Tag the verified release, for example round2-submitted. Pin the submitted URL to that deployment, disable automatic promotion from development and preserve compatible services through the required judging window. Use a separate development branch, preview URL and isolated database for later changes. An unpaid preview must still respect provider quotas. If the organizer explicitly allows judged updates, retest and record each permitted release. Delayed results alone confer no permission. Do not submit placeholders or present later work as completed at cutoff.

**After core readiness**, optimize in order: safer comparison and swap suggestions, Hinglish and reference recovery, then richer tracking or accessibility based on measured failures. Retain the previous release and compare model latency, tool calls and safety by version. No claimed improvement without a repeatable run.

| Rubric | Proof to collect | Walkthrough question |
|---|---|---|
| Auth 10 | Two isolated users and denied cross-user reads | Where is identity established? |
| Commerce 15 | ETA calculation, closed rejection, cancel cutoff | What survives a restart? |
| MCP 20 | External client transcript, typed discovery and consumed preview | Why can two requests create only one order? |
| Agent 20 | Referenced edit, clarification and separate approval | How does a message reach the actual MCP server? |
| Guardrails 15 | Rejected edits and unchanged state | Which rule still holds with no web agent? |
| Evals 10 | Reproducible command, per-case evidence, failures and costs | Why is a plausible answer insufficient? |
| Engineering 10 | Live URL, setup, tests, README, ARCHITECTURE.md and AI usage log | What would you change at higher load? |

**20-minute practice.** Spend 2 minutes on the user promise, 3 tracing auth and schema, 3 calculating a cart, 4 on MCP and checkout races, 3 on a multi-turn edit, 2 on safety, 2 on evaluation and hosting, 1 on limitations. For each module locate the relevant lines, explain input → decision → persisted effect, change one rule and predict the test that fails. Disclose AI assistance honestly. Never rehearse fictional results.

### Basis and verification

The owner’s portal screenshots establish scoring. The dataset README establishes IDs, ETA principle, closed flag, descriptions and the 25-case evaluation minimum. The earlier handover supplies the endpoint, eight tools and high-value rule pending the full organizer contract. The Principal Engineering specification contributes transaction safety and state-based evaluation. The MCP Research Blueprint contributes warm stone design, visible checks and useful swaps. The latter could not inspect individual rows. Neither report proves a live pass. The three-dish demo, case map and release gates are this synthesis.

Recheck [MCP specification](https://modelcontextprotocol.io/specification/latest), [TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk), [Inspector](https://modelcontextprotocol.io/docs/tools/inspector), [Postgres locking](https://www.postgresql.org/docs/current/explicit-locking.html), [Vercel Express](https://vercel.com/docs/frameworks/backend/express), [Neon](https://neon.com/pricing), [Render](https://render.com/docs/free) and [Gemini tool calling](https://ai.google.dev/gemini-api/docs/function-calling) at implementation time. These are verification targets, not certifications of account availability.
