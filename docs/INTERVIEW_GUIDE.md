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
