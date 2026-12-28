# Sprint 2 combined review

Base 77f0486. Integrated [backend 0f5bc9b](BACKEND_REPORT.md) and [frontend d9d6f9a](FRONTEND_REPORT.md) on the captain branch. Application and test candidate 96ce465. No migrations, scoring changes or new dependencies.

## Integration findings

The original browser journey implicitly reduced two portions to one when a customer tightened the budget to ₹300. The combined assistant correctly retained two portions. The regression now checks that no single-serving Add button appears before an explicit Hindi correction.

An English draft used the remaining balance as a whole-cart cap. With ₹286 in a ₹295 cart it could set a ₹9 limit. A fallback also copied the saved diet into temporary restrictions. The draft now requests cheaper rice without rewriting either setting. The browser test sends the draft and verifies the remaining balance, empty temporary settings, saved allergy and active cart cap. The discovery suite now runs inside the standard rehearsal.

## Local acceptance

Node 24, PostgreSQL 16, Chromium, key-free mode. The strict rehearsal and local production bundle verifier passed. Results include 112 tests, nine checksums, type checking, production build, dual seeding, 60 lab cases, restart retention, seven browser suites and seven confirmation continuations. Discovery passed at 320, 390, 768 and 1440 px plus simulated 200% reflow. The 24 targeted language probes passed across English, Hindi and Hinglish. Pune dessert recall remained 30/30 with zero extras. Mumbai and Hyderabad remained empty.

[First-turn results](results.json) and [field changes](changes.json) preserve the combined run. Against Sprint 1 all 40 outcomes, gaps, errors and cart revisions matched. Cases 6, 10, 17, 24, 31 and 38 avoided a fallback search. For 22, 27, 28, 30 and 35 all changed picks were ties on rating and price resolved by ID. No other case changed. Local p50/p95 were 27/36 ms. These are single-run loopback timings.

Scope limits include physical devices, manual screen reader checks, non-Chromium browsers, Gemini and live transactions. The release workflow checks the exact deployed SHA and public assets, health, readiness and MCP method handling. Use [Actions](https://github.com/sam300705/twiggy-genie/actions) for the final deployment outcome.
