# Captain C6 · Full ownership handover

The owner has transferred all remaining Twiggy Genie work to you. [Sprint 3 implementation, verification and remaining risks](sprint-3/CAPTAIN_REPORT.md) supersede the original task list below. This was the handover for [sam300705/twiggy-genie](https://github.com/sam300705/twiggy-genie). You own implementation, review, integration, production readiness, release and reporting. Complete routine decisions and subtasks independently. The two worker briefs below are now your work packages. If a worker delivers later, review and reconcile that work before duplicating it. Do not wait indefinitely for coworkers.

## First five minutes

1. Fetch origin, check Git status and preserve all local work. Read this file from `captain/c6-handoff`. The included commit `16c84e8` adds two regression tests and a rehearsal option to the foundation. Use this branch as the starting point for a new candidate branch or integrate that parent into current main after checking divergence. Do not force-push or replace existing work.
2. Check all branches, pull requests, recent issue comments including #5, #6 and #7, and any owner-supplied patch. Look specifically for `sprint3/meal-planner` and `sprint3/meal-experience`. At transfer neither branch nor a Sprint 3 patch was visible. Earlier Sprint 1 and 2 work is already integrated. Recheck before release.
3. Read the [current roadmap](sprint-3/README.md), [contract](sprint-3/CONTRACT.md), [fixture](sprint-3/meal-example.json), [backend brief](sprint-3/BACKEND.md), [frontend brief](sprint-3/FRONTEND.md), [captain brief](sprint-3/CAPTAIN.md) and [testing guide](TESTING.md). These are full assignments. Earlier restrictions separating worker file ownership do not prevent C6 working across the stack.
4. Review [architecture](../ARCHITECTURE.md), [API](API_CONTRACT.md), [chat](CHAT_EVENTS.md), [MCP](MCP_CONTRACT.md), [known limitations](KNOWN_LIMITATIONS.md) and [deployment](DEPLOYMENT.md). Use Node 24, npm ci, isolated local PostgreSQL and Chromium. In a prepared cloud workspace, source /workspace/.twig-pg/activate.sh if present. Do not rely on running services or temporary files surviving the transfer.

## Current release and outstanding work

- Last observed main and captain/integration were `b11fde6`. [Main CI](https://github.com/sam300705/twiggy-genie/actions/runs/52332510041) and [live checks](https://github.com/sam300705/twiggy-genie/actions/runs/52332510016) passed for that SHA. This is the shared foundation only. C5 did not release Sprint 3 worker features.
- Already shipped at `cc29b56` are AddMeal, MealSuggestion, the optional meal_suggestions event type and atomic POST /api/cart/meal. The contract enforces a single restaurant, 2–4 distinct items, current prices and restrictions, empty cart and owner-scoped idempotency. Replayed receipts represent the original operation. Refetch live state. Never use an edit as approval. No new MCP tool or migration is required.
- The previous full baseline passed 122 tests, 60 lab scenarios, 24 targeted language probes, seven review continuations and seven browser suites. First turns were 28 full, 12 partial and zero failed. [Sprint 2 results](sprint-2/results.json) are the comparison reference. Preserve original data, evaluation rules and evidence.
- On 16c84e8 the 124 tests include a price drift where the total stays unchanged and a race with a single-item edit. A real local chat request for rice and noodles for two under ₹600 at Royal Co 19 returned text and done without meal_suggestions. The cart and order history remained empty. The normal foundation rehearsal does not prove the combined feature works.

## Execute all three work packages

1. **Planner.** Implement or review bounded, multilingual, session-aware meal planning. Validate every line and constraint using the real MCP data. Use integer paise, preserve budgets and allergen exclusions, avoid silent substitutions and refuse unsupported requests safely. Emit the typed event plus fallback text. Include the backend brief's candidate quality, performance, multilingual and adversarial cases.
2. **Customer experience.** Implement or review accessible meal comparison, selection, empty-cart guard, one atomic write, context reconciliation, expiry and error recovery. Add optional explicitly started voice drafts, language selection, cancellation, privacy guidance, typed fallback and keyboard support. Never auto-send transcripts or automatically approve. Include the frontend brief's meals.mjs and voice.mjs browser tests. Separate mocked evidence from physical-device testing.
3. **Integration and release.** Add an independent real planner → SSE → UI → cart → approval journey without suggestion interception. Cover English to Hindi to Hinglish, stale prices and restrictions, duplicate activation, response loss after commit, nonempty cart, cross-login isolation, and the ₹2,000 threshold. Verify exactly one basket revision and no order before deliberate confirmation. Fix issues and retest. Update worker reports, roadmap and handover with measured outcomes and remaining risks.

## Acceptance and release order

- Run targeted tests, type checks, build, catalog checksums and the full release rehearsal on a clean committed candidate. After the workers' code is present run `node scripts/rehearse.mjs --sprint3`. This includes strict language probes and both new frontend suites. It currently stops on missing scripts by design. Also run the independent combined journey and verify the local production bundle. Never use a fixture-only pass as proof of a live planner.
- Inspect changes.json and every altered outcome, trace and recommendation. Preserve Pune 30/30, the no-inventory cases, all approval gates, all 60 lab cases and 24 language probes. Test rollback compatibility. Record commit, commands, actual results, unrun checks and risks.
- Only after combined verification, push the candidate to captain/integration, await successful GitHub CI, recheck main and worker tips, then fast-forward the tested candidate to main. Avoid changing main while deliveries or required evidence are missing. Verify both main CI and the owned Vercel workflow for the exact deployed SHA. Report links, residual limitations and next steps to the owner.

## Operating boundaries

Use free services only. No real payments, production data changes, unapproved outbound messages, exposed credentials or competition submission edits. Only use https://twiggy-genie-sam300705.vercel.app for read-only live app checks. The short original submission hostname belongs to someone else. Do not access it. Use disposable local data for mutation, load, restart, recovery and fault tests. Keep Gemini optional. After Sprint 3, assess additional needs from measured outcomes before committing to new scope.

## Final C5 verification

The local foundation rehearsal on 16c84e8 completed successfully with strict language checks. All 124 tests, 60 lab cases, 24 language probes and seven review continuations passed. The first-turn comparison showed no changes from Sprint 2. The separate --sprint3 preflight stopped on missing meals.mjs and voice.mjs. Neither Sprint 3 branch appeared in the final remote check. Main remained at b11fde6. No combined release was attempted.
