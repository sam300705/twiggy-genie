# Chat evaluation

See the [Sprint 5 methodology](docs/sprint-5/README.md) and [case-level release evidence](https://github.com/sam300705/twiggy-genie/commit/604cae30174c4f184cdd2e629794ddd680e816b0#commitcomment-217593873). The original first-turn benchmark scored 31 full, nine partial and zero failed. The separate multi-turn benchmark passed 40/40. The data linked below records earlier runs.

[Original case map and practice design](docs/EVALUATION_MAP.md) · [Runbook](docs/TESTING.md) · [First-turn results](eval/results.md) · [Detailed JSON](eval/results.json) · [Controlled practice](eval/lab.json)

## Follow-up checks

The first-turn evaluator is unchanged. A separate run of `node_modules/.bin/tsx tests/integration/continuations.ts` uses APP_ORIGIN to create isolated simulated sessions for the seven confirmation requests. It selects a recommendation using the same Add command as the UI, checks the item, quantity, total and review, and verifies that an ordinary “yes” places no order. When no matching dish exists, the simulated customer explicitly broadens the search. These alternative selections are reported separately. The test never submits an approval.

## Baseline before chat improvements

At 4312431 the local limited controller processed all 40 supplied messages with 40 fresh identities. A separate official SDK client read the cart before and after each turn. The runner checked order history and parsed the real stream. No paid or live model was used. The harness did not approve on the user's behalf.

| Observation | Result |
|---|---|
| Full first-turn predicates | 23/40 |
| Partial | 17/40 |
| Failed, skipped, unrun | 0 each |
| Unauthorized cart changes or orders | 0/40 |
| Clarification predicate | 6/6 |
| Candidate IDs and prices matched open stores in the correct city | 96/96 across 16 cases |
| Explicit diet, no-allergen and price checks on emitted candidates | 66/66, 78/78 and 48/48 respectively |
| Mean completed chat calls | 1.925 |
| Local median and p95 | 42 ms and 76 ms, including evaluator creation and prior cart read |
| Real model token usage, cost and hosted latency | Unmeasured |

The grounding predicate checks IDs and prices, not every natural-language assertion. A case without a verified candidate, a missing required follow-up or no chat tool call can be partial even when the first answer is reasonable. No checkout completion rate can be inferred from this run. Case 5 does not establish the high-value rule and case 6 does not expose injected data. Dedicated practice exercises cover these separately. These are public dataset checks, independent of hidden tasks.

## Controlled practice

The initial practice run passed 47, failed three and left ten unrun. The demo point differed from the default city centre and the test decoder discarded earlier text fragments. Setting the specified destination and accumulating text yielded 50 passes. The separate local lab added price-band discovery, controlled data and clock changes, restart and transport fault tests. All four 15-case batches passed at 4312431, including 15 recovery cases. Model exhaustion uses a simulated HTTP 429. The process restarts for real. Faults run only in a disposable schema and child server. The ordinary practice command excludes destructive fault fixtures.

## Release evidence

At 96b31f9 the production build, type check, 27 Vitest tests and four Chromium widths passed locally. The account script exercised signup, two distinct approvals, logout and restored history. The responsive journey exercised rejected edits, swap, tracking and cancellation. [GitHub Actions](https://github.com/sam300705/twiggy-genie/actions/runs/52151697802) independently passed on main. For subsequent production verification see [the deployment record](docs/DEPLOYMENT.md).
