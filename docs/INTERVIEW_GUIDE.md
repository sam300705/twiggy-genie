# Twenty-minute live walkthrough

| Minutes | Show | Explain and prove |
|---|---|---|
| 0–2 | README and browser | Simulation, scope, verified local mode and remaining access gaps. Define success as an eligible dish and a separately approved, trackable order. |
| 2–4 | Session and Profile | Sign up, inspect profile, explain token memory and logout. Contrast evaluator isolation with returning accounts. |
| 4–7 | Royal Co example | Show the two same-name dishes. Reproduce ₹286, refused ₹572, explicit ₹456 swap and ₹44 remaining. Explain why removing soy dishes changes the shortlist. |
| 7–10 | server/agent and web/src/api.ts | Trace one message to session authentication and profile merge, controller, official SDK, tool events and card rendering. Explain the optional Gemini keyword and limited parser. |
| 10–13 | server/mcp and server/commerce | Follow one strict tool input through auth, shared SQL transaction, quote and rollback. Explain how menu descriptions are excluded. |
| 13–16 | Review and checkout | Preview digest, expiry, owner, snapshot equality, row locks, two approvals, receipt and restart. Demonstrate a stale edit. |
| 16–18 | eval/lab.json and eval/results.md | Distinguish supplied utterances, controlled practice, skipped checks and live evidence. Show why the missing restaurant cannot prove injection resistance. |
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

**Why did the green build miss the incident?** Local tests execute the bundled handler with an isolated PostgreSQL schema. Vercel selects the deployment and routes HTTP requests before that code runs. Show the [observations](DEPLOYMENT.md#c4-incident-and-recovery-checks). The homepage title alone cannot identify the release. The deployed commit remains unknown.

**Can one extra digit change an order?** In the old controller, “add D04520” matched D0452 by substring and changed the demo cart from ₹0 to ₹286. No order was placed. Open server/agent/chat.ts and show the exact ID comparison against eligible options. Rehearse “add D0452 or D9999” after searching for rice at Royal Co 19. The agent should request clarification. In eval/retention.ts the cart revision stays zero through these ambiguous messages. Explain why an unchanged total alone could miss a write.

**How does the assistant handle Hinglish?** Try “bina gluten ke” followed by “peanuts mat daalna”. Show the session limits and the separate account profile. “Search reset karne se temporary filters hatenge, profile ki allergy nahi.” Labels are simulated. Real diners should verify ingredients with the restaurant.

**Did all 40 tasks succeed?** No. Only 23 met every measured first-turn predicate. Seventeen were partial. The 60 controlled checks exercise separate scenarios, including recovery. They do not turn partial conversations into completed orders. Neither suite measures live Gemini quality.
