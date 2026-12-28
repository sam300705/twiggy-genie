# Sprint 5 · Three-minute demo

Use a disposable local database with Node 24 and Chromium. Keep a browser tab with the [case report](https://github.com/sam300705/twiggy-genie/commit/604cae30174c4f184cdd2e629794ddd680e816b0#commitcomment-217593873) ready. Use the owned production site only for read-only verification. All checkout demonstrations are simulated.

| Time | Action | Point to make |
| --- | --- | --- |
| 0:00–0:25 | Explore demo, use city centre, choose Bengaluru, vegetarian, ₹600 and no exclusions. Start with an empty cart. | “Genie checks what is available, keeps the group within budget and lets the customer decide.” |
| 0:25–1:15 | Ask “rice and noodles for two under ₹600 at Royal Co 19”. Compare the dishes, prices, allergens and estimated times. Ask “बिना सोया”. | The agent applies the exclusion to the whole plan. Listed allergens cannot guarantee medical safety. |
| 1:15–2:05 | Send “reset search”, repeat the first request, then add one meal and inspect the basket. Type “yes” and check Orders. | A basket edit is separate from consent. Typed agreement cannot authorize payment or placement. |
| 2:05–2:40 | Request “review”. Check the items and total before pressing the explicit confirmation button once. Show the receipt and cancel the simulated order. | A stale bill requires fresh review. Above ₹2,000, a second distinct approval is required. |
| 2:40–3:00 | Open the case report and show cases 5, 6 and 34. | “We passed 40 scripted journeys. The unchanged first-turn benchmark has 31 full, nine partial and zero failed. Some safe outcomes deliberately leave the cart empty.” |

## Follow-up questions

**What happens when the budget cannot work?** On a fresh Pune vegetarian session set ₹400. Ask “order 10 paneer biryanis for the office”, then “show me any dishes”. The ₹40 per serving limit still applies. Ask “show any dishes for one” to change quantity explicitly.

**What happens on two clicks or a lost response?** The browser locks the pending action. The server verifies the current owner, cart, review and approval step under a transaction. Reconcile cart and order history before retrying. Show the [browser approval test](../tests/frontend/approvals.mjs) and [high-value control](../eval/exceptional.ts).

**What did the benchmark actually prove?** The 40 original sessions plus two separate controls use 42 identities. The high-value control needs a different budget. The hostile restaurant control needs a venue that exists. Import discards untrusted descriptions. This does not test a model reading malicious text. The [scoring guide](sprint-5/README.md) explains the two benchmarks.

**What if the microphone is unavailable?** Type the same message. Voice requires explicit activation. The browser may process audio remotely. A transcript becomes an editable draft only when selected. No speech is treated as authorization.

## Device acceptance still requiring hardware

On a physical phone record device, OS, browser and screen reader version. Use a local test deployment with a secure origin and no personal data. Check permission denial, silence, English and Hindi, Stop during the last word, Cancel, backgrounding and return to typing. Confirm no draft is sent until Send. Use TalkBack or VoiceOver to navigate review, check totals and exclusions, dismiss the dialog, and confirm focus returns to the composer. Record observed failures without retaining audio or credentials. Chromium speech fixtures and keyboard tests cover browser behavior only.

## Twenty-minute live walkthrough

| Minutes | Show | Explain and prove |
|---|---|---|
| 0–2 | README and browser | Simulation, scope, verified local mode and remaining access gaps. Define success as an eligible dish and a separately approved, trackable order. |
| 2–4 | Session and Profile | Sign up, inspect profile, explain token memory and logout. Contrast evaluator isolation with returning accounts. |
| 4–7 | Royal Co example | Show the two same-name dishes. Reproduce ₹286, refused ₹572, explicit ₹456 swap and ₹44 remaining. Explain why removing soy dishes changes the shortlist. |
| 7–10 | server/agent and web/src/api.ts | Trace one message to session authentication and profile merge, controller, official SDK, tool events and card rendering. Explain the optional Gemini keyword and limited parser. |
| 10–13 | server/mcp and server/commerce | Follow one strict tool input through auth, shared SQL transaction, quote and rollback. Explain how menu descriptions are excluded. |
| 13–16 | Review and checkout | Preview digest, expiry, owner, snapshot equality, row locks, two approvals, receipt and restart. Demonstrate a stale edit. |
| 16–18 | eval/lab.json and docs/sprint-5/README.md | Distinguish supplied utterances, controlled practice, skipped checks and live evidence. Show why the missing restaurant cannot prove injection resistance. |
| 18–20 | Debug a change | Tighten one budget in a test, predict the rejection, run the test and point to the unchanged cart. End with deployment limits. |

## Three-line proposal

Twiggy Genie helps diners compare meals by budget, diet, allergens and delivery time.  
Eight MCP tools and the web app share one PostgreSQL cart with explicit, expiring checkout approval.  
A simulated order journey shows what changed, why an edit was rejected and how to choose a cheaper alternative.

## Debugging drills

- A card disappeared. Inspect the actual text frame, recommendations regex and exact ID. Compare the SDK menu with the chat constraints. Write a failing parser test before changing formatting.
- A ₹572 cart slipped through. Check whether budget was a profile setting or a conversational limit. Trace the profile revision and quote in paise. Exercise REST and MCP against the same owner.
- A second click follows a timeout. Inspect orders first. Reproduce with two concurrent placement calls. Explain the transaction, receipt key and single-use constraint.
- Tracking froze after a restart. Compare placed timestamp, database clock and browser polling. Verify the persisted order by ID through track_order.
- Modify simulated travel speed in a local branch. Recompute ETA, update the documented assumption and test a distance boundary. Keep the handoff files unchanged.

## C4 live debugging rehearsal

**Why did the green build miss the incident?** Local tests execute the bundled handler with an isolated PostgreSQL schema. Vercel selects the deployment and routes HTTP requests before that code runs. Show the [observations](DEPLOYMENT.md#c4-incident-and-recovery-checks). The homepage title alone cannot identify the release. The disputed historical release could not be identified. The owned release now checks the readiness SHA and exact client bytes.

**Can one extra digit change an order?** In the old controller, “add D04520” matched D0452 by substring and changed the demo cart from ₹0 to ₹286. No order was placed. Open server/agent/chat.ts and show the exact ID comparison against eligible options. Rehearse “add D0452 or D9999” after searching for rice at Royal Co 19. The agent should request clarification. In eval/retention.ts the cart revision stays zero through these ambiguous messages. Explain why an unchanged total alone could miss a write.

**How does the assistant handle Hinglish?** Try “bina gluten ke” followed by “peanuts mat daalna”. Show the session limits and the separate account profile. “Search reset karne se temporary filters hatenge, profile ki allergy nahi.” Labels are simulated. Real diners should verify ingredients with the restaurant.

**Did all 40 tasks succeed?** No. In the historical C4 run, 23 met every measured first-turn predicate and 17 were partial. See the Sprint 5 results above for current evidence. The 60 controlled checks exercise separate scenarios, including recovery. They do not turn partial conversations into completed orders. Neither suite measures live Gemini quality.
