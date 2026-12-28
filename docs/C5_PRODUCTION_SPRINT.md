# C5 production sprint · Find a real option, approve it once

## Start here, next captain

Sprint 1 is complete. Follow the [Sprint 2 plan](sprint-2/README.md). This plan followed [the C4 handover](CAPTAIN_C5.md). The combined candidate is documented in [C5 verification](releases/b8a0dbb/verification.md). The historical baseline is in [release 0f9f04e](releases/0f9f04e/verification.md). The local starting commit was a766ab2. Fetch main, compare branch tips and open PRs, and check for existing work before assigning or merging. Start new work from main containing this document. Older worker branches are historical.

| Priority | Owner and brief | Status and acceptance |
| --- | --- | --- |
| P0 | Captain · integration | Integrated at b8a0dbb. See [evidence and evaluator correction](releases/b8a0dbb/verification.md). Verify Actions on the release SHA. |
| P0 | [Backend prompt](C5_BACKEND.md) · `c5/dessert-recall` | Issue 5 patch applied as f820b50. Strict audit and chat regression passed. |
| P0 | [Frontend prompt](C5_FRONTEND.md) · `c5/checkout-clarity` | 8f50c52 integrated. Keyboard, expiry, repeated clicks and real two-step checkout passed locally. |
| P1 | Backend and captain | Test English, Hindi and Hinglish corrections across turns. Verify retained exclusions, quantities, explicit reset, MCP interoperability and safe retries. |
| P2 | Frontend and captain | Compare recommendations, show price and allergen evidence, and test mobile recovery. Measure completion and errors on the same journeys before and after. |
| P3 | Captain | Consider opt-in voice, model routing or indexes only after measuring comprehension gaps or latency. Preserve key-free operation. |

Update the table when work changes hands. Record branch, PR or patch, commit, tests, remaining risks and next owner. Keep production release evidence separate from local results.

## Historical baseline

On a766ab2 in limited mode, type checking, build, 9 handoff checksums, 47 tests and Chromium checkout with cancellation at 320, 390, 768 and 1440 px passed. Local readiness returned OK. Direct verification was unavailable because the network proxy returned HTTP 403. No new live benchmark or deployment was verified.

Run `node --import tsx scripts/audit-desserts.mjs` from the root after npm ci. Add `--strict` to enforce full recall. Before f820b50 strict mode failed with 20 missed Pune rows and zero extra matches. Keep this check separate from the official evaluator.

## Team rules

Work in separate branches. Return a patch or PR, changed files, test output, residual risks and unrun checks. Use Node 24, local PostgreSQL and limited mode. No live writes, deployment, paid services, benchmark edits or shared contract changes. Report a contract gap to the captain before depending on it.

## Captain's assessment

The Engineering Improvement Plan gives useful concrete recall hypotheses. The Deep Research Engineering Package gives a better sequence for validation, constraints and consent. Use an independently checked catalog reference before adding search infrastructure. Preserve deterministic commerce and the existing eight MCP tools. Neither report proves current production health.

- The archived 0f9f04e run recorded 28 full, 12 partial, zero failures. Seven cases (1, 2, 8, 15, 22, 29, 36) reached review in separate continuations. Keep the approval stop. Cases 15 and 29 require permission even to broaden the selection.
- Cases 20 and 34 request vegetarian desserts under ₹150 with a tree nut exclusion in Mumbai and Hyderabad. Both have zero open matching rows across all five dessert names. Pune is a separate positive control. The planner misses 20 of 30 rows there. This measures a category predicate, not end-to-end ranking, actual food safety or an expected benchmark gain.
- Case 5 requests ten paneer biryanis in Pune within ₹400. The current cart sums unit prices times quantities in paise (server/commerce/index.ts). Use ₹40 per unit as the ceiling. The plan's tax and delivery assumptions do not match this code. Test high-value approval separately. Preserve venue and soy constraints in 6 and 10.
- Do not introduce pg_trgm, a provider switch or a new checkout protocol in this sprint. Require demonstrated residual misses, latency or replay failures before choosing those changes.

## Captain integration and release

1. Review both diffs separately. Run node --import tsx scripts/audit-desserts.mjs --strict after backend integration. Baseline deliberately fails strict mode. Check real chat results against independent fixtures and inspect any newly eligible recommendation.
2. Validate local duplicate and concurrent approvals, ownership, stale revisions and retries across REST and MCP. Require one order at most per approved review and no order from chat assent. Block release on any safety, consent or ownership regression.
3. Follow docs/TESTING.md in a disposable environment. Run type check, checksums, tests, build, lab, browser, eval and continuations. Capture generated artifacts separately. Compare all 40 traces with docs/releases/0f9f04e, explain every changed case and report continuations separately. No scoring changes.
4. Verify owned deployment identity and readiness before release. Record commit, CI, deployment ID, test evidence and previous known-good deployment. Hold if unverified. On regression restore the verified prior deployment after checking schema compatibility. Leave competition submission alone.
5. Next sprint prioritizes stale conversational constraints across Hindi/Hinglish corrections, explicit uncertainty for missing allergen data, MCP client compatibility and measured warm/cold latency. Defer voice, embeddings and additional providers until the core journeys pass.
