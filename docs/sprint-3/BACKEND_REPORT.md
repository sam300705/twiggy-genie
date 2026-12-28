# Sprint 3 meal planner

The shared candidate started from `8d9a2691b87c0a06829ac35aa9a790efe57bd355`. The captain records the integrated head and full rehearsal after combining both work packages. This report covers local backend evidence only.

## Before and after

I ran the baseline in an isolated archive with simulated Bengaluru delivery, vegetarian diet, ₹600 cap and an empty cart. The rice and noodles request at Royal Co 19 returned no verified single-dish match. The ₹1 meal and soy-free Royal Co 19 meal returned refusals. Two dosas produced a normal dish list. None emitted a meal event.

- `server/agent/planner.ts` parses a planning request and ranks eligible combinations. It reuses the language and constraint helpers. Per-person currency becomes a total before session limits apply. Same-store and comparison refinements refer to the first offered plan. A tighter budget or existing exclusion continues to apply.
- `server/agent/chat.ts` retires single-dish references and emits at most one meal event plus plain text. A planning request uses a cart read and up to two search pages including dishes, at most three MCP calls. Nonempty carts are left alone. Only canonical planner fields persist with session state. Named venues are resolved to catalog IDs. An unresolved venue retains a flag to prevent accidental broadening.
- `tests/backend/planner.test.ts` adds 59 tests. `tests/backend/vercel.test.ts` adds nine bundled journeys with real local MCP and PostgreSQL. The journeys check price and ETA against fresh menus, order count and cart revision. A separate explicit POST adds a returned meal and subsequent planning cannot overwrite it.

## Search and limits

The planner reads at most 20 restaurants, inspects up to 100 rows at each and retains the first 25 eligible lines sorted by price, rating and ID. It enumerates combinations of two to four lines without permutations. Different size labels of one dish cannot fill separate slots. The upper bound is 300 pairs, 2,300 triples and 12,650 quartets per restaurant, or 305,000 combinations overall. Only three ranked results survive. The ranking uses mean dish rating by default, with explicit price, speed, heat or variety preferences and stable tie breaks. Allocations are balanced, with extra servings assigned to cheaper lines. Two to ten diners are supported. Prices use integer paise and the maximum line ETA counts travel once.

A separate exhaustive pair reference on 2–10 distinct synthetic dishes and four caps found zero discrepancies across 36 comparisons. A 25-line synthetic menu visited 15,250 combinations. These checks do not prove completeness beyond the search limits. More than 25 eligible lines, uncommon food terms, unrecognized phrasing and requests for uneven allocations can leave valid meals undiscovered. The parser is rule-based. It cannot infer medical safety or portion sufficiency. The fallback describes only menus checked.

Five local in-memory runs on the supplied Bengaluru catalog, measured with Node's performance clock, gave the following ranges. Network and database times are excluded.

| Request | Combinations visited | Results | Elapsed ms |
| --- | ---: | ---: | ---: |
| Royal Co 19, rice and noodles, two servings, ₹600 | 108 | 3 | 1.07–23.37 |
| Vegetarian, four servings, variety, ₹600 | 36,573 | 3 | 120.37–261.95 |
| Vegetarian, one-minute ETA | 0 | 0 | 0.22–0.93 |

## Validation

- `npm run backend` passed 146/146 on a disposable local PostgreSQL cluster. The bundled tests include the exact ₹456 minimum, ₹455.99 rejection, an unknown venue, a soy exclusion, instruction injection, bilingual follow-ups across restart, stale ordinals and IDs, and the explicit atomic edit. The one edit created revision 1 with two lines and zero orders.
- `npm run check` passed. The strict language audit passed 8/8 in each of English, Hindi and Hinglish. The strict dessert audit matched 30/30 Pune and found no extras or misses in Mumbai or Hyderabad.
- The captain owns the combined build, full test suite, clean rehearsal, independent browser journey and remote CI. I did not perform remote operations, publish changes, test a live deployment or send data to a model.
