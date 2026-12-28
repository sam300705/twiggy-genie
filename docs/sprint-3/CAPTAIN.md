# Captain · Sprint 3 engineering and release ownership

## Foundation delivered at cc29b56

- Added MealSuggestion, AddMeal and the optional typed meal_suggestions stream event. The [contract](CONTRACT.md) and [fixture](meal-example.json) let the two workers build independently. The planner and cards are separate deliverables.
- Added authenticated POST /api/cart/meal. The existing owner lock, session policy, current menu checks and checkout quote run inside one database transaction. A successful edit requires an empty cart, matching revision, exact per-line prices, one venue, an eligible combined basket and a fresh or matching owner-scoped request ID. No migration or new MCP tool. Added server duration and request ID response headers without logging meal contents.
- Added [transaction tests](../../tests/integration/meals.test.ts) for malformed and cross-origin requests, budget and dietary conflicts, changing temporary limits, stale quotes, owner isolation, competing writes, identical retries and two approvals. The local bundled handler accepted the example for ₹514 at the simulated Bengaluru centre in one revision with two lines, 42 minutes and no order.
- Changed the release comparison baseline to the Sprint 2 results. The 40-case evaluation and scoring logic are unchanged.

## Captain work after both branches arrive

1. Confirm both base SHAs, review touched paths, compare diffs and reject contract drift. Check for handoff patches in issues as well as remote branches. Verify every meal field against primary menu records, inspect the constraint order, and replay changing cart and account identity at every boundary.
2. Add an independent cross-stack browser journey using the real streaming planner and cards. Exercise English → Hindi → Hinglish narrowing, one valid meal, a stale option, post-commit network loss, double activation and a fresh explicit checkout. Verify exactly one basket edit, no premature order, no replay and correct recovery. Verify keyboard-only use, unsupported voice and prohibited microphone states.
3. Add the worker scripts to the isolated release rehearsal once delivered. Compare full first-turn traces, tool counts and latency on identical hardware. Check bounds on planner work and same-account races. Keep diagnostic timing, fixture tests and live results separate. Inspect emitted diagnostics for private data.
4. Run strict rehearsal, both new suites, bundled checks and CI on the combined candidate. Require the Sprint 2 baseline to remain intact, including 24 language probes and all approval and allergy checks. Record which tests use real local services and which use controlled fixtures. Never inflate the score or change the benchmark to pass.
5. Verify the previous compatible release and rollback procedure, then fast-forward only the reviewed candidate. Wait for main CI and the exact production release check. Publish the SHA, evidence, limitations and next owner. If a release gate fails, hold the release, isolate the cause and retest.

## Foundation verification

[Integration CI](https://github.com/sam300705/twiggy-genie/actions/runs/52331943727) passed on cc29b56. The strict local rehearsal passed 122 tests, nine checksums, build, type checks, 60 lab cases, seven browser suites, 24 targeted language probes and seven approval follow-ups. The 40 first turns retained 28 full, 12 partial and zero failures with no differences in the compared outcome, ID, trace, revision, error or gap fields. Local p50/p95 were 135/268 ms in this run. Do not compare timings across machines. Neither meal planner nor voice UI is part of this baseline.
