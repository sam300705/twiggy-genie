# C5 combined release candidate

Application commit `b8a0dbb` integrates the [backend patch from issue 5](https://github.com/sam300705/twiggy-genie/issues/5#issuecomment-8154181629) applied as `f820b50`, the evaluator correction `10d53e5` and frontend commit `8f50c52`. Both deliveries were reviewed against main at `b108271`.

## Evaluation discrepancy

The old name regex rejected seven valid Fruit Custard and Peanut Chikki recommendations across Bengaluru case 13 and Delhi case 27. [Original evaluator on the backend patch](legacy.json) recorded 26 full, 12 partial and 2 failed. [Catalog-based evaluator on the combined app](results.json) recorded 28 full, 12 partial and 0 failed. The two runs returned identical IDs, tool traces, revisions and gaps. The difference in outcomes is a reference correction, not a performance gain.

The new check uses the restaurant cuisine in the checksum-pinned inventory. A separate [catalog regression](../../../tests/integration/dessert-catalog.test.ts) proves that those 325 dish IDs equal exactly the five dessert families and their serving variants. Revisit that assumption before importing mixed menus. No case-specific rules, ranking changes or changes to approval, diet, price or allergen checks were made. Compared with [the old release](../0f9f04e/results.json), only the picks for 13 and 27 changed.

## Reproduction

Follow [the test runbook](../../TESTING.md) using Node 24, isolated PostgreSQL 16, system Chromium and limited mode. Keep historical artifacts intact. For the standalone browser scripts use a loopback origin with matching PORT and CHROMIUM set to the installed browser executable.

- Run the strict dessert audit. Pune went from 10 to 30 of 30 matches, with no extras. Mumbai and Hyderabad remained empty. The real chat fixture also exercises independent peanut and dairy exclusions and closed venues.
- Run type checking, build, handoff checksums, npm test, lab, first turns and continuations. The local candidate passed all nine checksums, 62 tests, 60 lab cases, restart retention and seven review continuations. No confirmation was submitted by the continuation runner.
- Run tests/integration/browser.mjs and tests/integration/checkout-accessibility.mjs with Node. Both passed at 320, 390, 768 and 1440 px. The latter uses simulated threshold previews and failures. tests/frontend/account.mjs separately verified actual local two-stage checkout at ₹2,288, empty order history after the first step, and a single persisted receipt after the second at both tested widths.
- The production verifier passed locally against built web assets and api/index.mjs with a simulated release SHA. For deployment evidence check the [production workflow](https://github.com/sam300705/twiggy-genie/actions/workflows/production.yml) for the exact main commit. Local results do not establish live availability.
- The extended frontend journey, filters and recovery scripts passed locally, covering ten recovery checks across two widths, including a truncated response after placement.
