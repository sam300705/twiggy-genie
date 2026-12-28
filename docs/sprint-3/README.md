# Sprint 3 · Plan a meal, compare it and add it safely

See the [combined report](CAPTAIN_REPORT.md), [backend results](BACKEND_REPORT.md) and [frontend results](FRONTEND_REPORT.md). The original assignment follows.

The starting application is [891ba59](https://github.com/sam300705/twiggy-genie/commit/891ba59). [Sprint 2 evidence](../sprint-2/CAPTAIN_REPORT.md), [CI](https://github.com/sam300705/twiggy-genie/actions/runs/52328059309) and [production verification](https://github.com/sam300705/twiggy-genie/actions/runs/52328059306) are the baseline. Both coworkers start from current main containing this directory. Record the actual base SHA.

| Owner | Whole assignment | Branch | Status |
| --- | --- | --- | --- |
| [Captain](CAPTAIN.md) | Shared types, atomic cart, transaction safety, diagnostics, independent tests, integration and release | captain/integration | Integrated and tested |
| [Coworker 1](BACKEND.md) | Multilingual meal planning, session personalization, constrained combinations, grounded alternatives, adversarial and performance tests | shared checkout | Integrated in bb29347 |
| [Coworker 2](FRONTEND.md) | Accessible meal comparison, cart review, voice drafts, multilingual guidance, stale state and recovery tests | shared checkout | Integrated in 40148d1 |

## Milestones for all three owners

1. **Foundation.** Use [the fixed interface](CONTRACT.md) and [sample payload](meal-example.json). No merge between worker branches. The producer can test the stream directly. The consumer can intercept just the suggestion stream and exercise the real cart endpoint.
2. **Parallel build.** Own every item in the assignment through delivery. Plan your own commits, run checks and fix regressions as you go. Keep working on independent tasks if one dependency is blocked. No repeated prompts are expected. Do not modify another owner's files. Record contract issues for the captain.
3. **Combined review.** Captain inspects both diffs, validates real producer and consumer together, checks every changed trace against Sprint 2, then runs strict rehearsal and integration CI. Keep rollback at the last verified compatible main SHA. Hold on any unauthorized order, unsafe choice, partial cart write, cross-session leak or unexplained regression.
4. **Release.** Only the captain integrates to main. Confirm exact served SHA, built assets, readiness, health and MCP method via owned release workflow. Live probes stay read-only. Record evidence and remaining risks.

## Acceptance journeys

- Bengaluru vegetarian, ₹600, empty cart. Ask for rice and noodles for two at Royal Co 19. Compare correctly priced options, add exactly one meal, show the cart and stop. No order until explicit review and approval.
- Follow up in a different language to exclude soy or lower the budget. Retire prior cards. Never invent alternatives or relax the restriction. Reset temporary filters and confirm the saved profile survives.
- Change a price, cart revision, identity or eligibility between display and Add. Show a recovery action without a partial cart. Test request duplication and connection loss after commit. Recover the real state without replaying the write.
- A separate high-value fixture must require two deliberate approvals above ₹2,000. At ₹2,000 one approval suffices. Bare assent and a voice transcript cannot approve.
- Preserve ordinary single-dish searches, all eight MCP tools and key-free mode. Support typing without voice permission. No paid plans, new providers, persistent preference tracking or real orders.

## Delivery rules

Use Node 24, a disposable local PostgreSQL database and Chromium. Follow [testing instructions](../TESTING.md). No live data, production requests, scoring changes, historical report edits, dependency changes or unsolicited external messages. Include base and head SHAs, changed paths, commands, exact results, skipped checks and remaining risks. Push only your assigned branch. If write access fails, return a complete git format-patch series from your recorded base and check that it applies. Keep real evidence separate from fixture tests.
