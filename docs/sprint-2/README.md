# Sprint 2 · P1 · Keep the customer's intent through checkout

Start from the latest main containing this directory. Sprint 1 shipped at [7b88dca](https://github.com/sam300705/twiggy-genie/commit/7b88dca) with [CI](https://github.com/sam300705/twiggy-genie/actions/runs/52321730756) and [production verification](https://github.com/sam300705/twiggy-genie/actions/runs/52321730713). [Sprint 1 evidence](../releases/b8a0dbb/verification.md) stays fixed.

## Combined review

Captain integrated both deliveries at 8c82202 and corrected refinement drafts at 96ce465. See the [combined evidence](CAPTAIN_REPORT.md). Both worker briefs below are historical. Check the [production workflow](https://github.com/sam300705/twiggy-genie/actions/workflows/production.yml) for the release SHA before relying on deployment status.

## One assignment per person

Each owner takes the whole linked brief through implementation, testing, self-review, corrections and delivery. Start both workers in parallel. No intermediate approvals or new prompts are needed for items within the briefs. Continue independent items when blocked. Record the exact dependency and reproduction in the handoff. Keep each branch based on main, with no dependencies on the other worker branch.

| Owner | Scope | Branch | Progress |
| --- | --- | --- | --- |
| [Coworker 1](BACKEND.md) | Language, persistent corrections, safe references, ranking, clarification, regression corpus | sprint2/language-context | [Reviewed 0f5bc9b](BACKEND_REPORT.md) |
| [Coworker 2](FRONTEND.md) | Active filters, comparison, grounded explanations, stale state, recovery, responsive accessibility | sprint2/discovery-ux | [Reviewed d9d6f9a](FRONTEND_REPORT.md) |
| Captain | Shared contract, budget consistency, cross-session and MCP tests, language audit, release automation | captain/integration | Combined candidate 96ce465 |

## Target journeys

1. A vegetarian customer excludes peanuts and sets ₹500. Ask for rice under ₹300 without soy. Follow up in a different language for a cheaper option. Show only eligible rice, or explain why none qualifies. Profile, temporary limits and cart cap should be distinguishable.
2. Compare two dishes, tighten the budget, then try the old selection. Never silently substitute another item. If the recommendation became invalid, require a fresh choice. Leave the cart unchanged until the customer explicitly edits it.
3. Reset temporary filters. Saved allergies, existing cart quantities and an active checkout cap survive. Another login on the same account sees shared profile and cart state without inheriting private chat restrictions.
4. Interrupt the stream or drop the connection after an approval. Recover from server state. Never replay a placement automatically. Confirm once at ₹2,000, twice above it.

## Contract and boundaries

Read [the search-context contract](../API_CONTRACT.md#search-context). Use the existing chat stream, REST endpoints and eight MCP tools. No new event or database column is required. The effective profile covers persisted restrictions. Typed meal, heat, ETA and ranking preferences belong to the active search and must not be presented as permanent guarantees. All amounts are rupees on the wire. Preserve explicit approval, ownership, allergy labels, budgets, simulated commerce and existing API clients. A missing allergen listing cannot prove safety.

Work only with local disposable data, Node 24 and key-free limited mode. Preserve handoff data, scoring, tracked screenshots and historical reports. No live calls, deployments, merges to main, paid services, new providers or credential sharing by coworkers. Use a branch push or return a complete patch if write access is unavailable. No destructive Git operations. Out of scope this sprint are voice, embeddings, provider routing and a wholesale redesign.

## Captain integration checklist

- Fetch both tips, verify the base SHAs and changed paths, review commits separately, then integrate on captain/integration. Keep changes to shared contracts, DB, commerce, eval, CI and release scripts with the captain.
- Run the [local rehearsal](../TESTING.md#sprint-2-release-rehearsal) with strict language checks after the backend lands. Run each new worker suite as well. Validate all four journeys together and inspect the per-case diff. Require 24/24 language probes, Pune 30/30 without extra matches, no first-turn regressions, seven reviews without automatic orders, all practice cases, and no safety or consent regressions. A valid no-match is acceptable. Never trade safety for recall.
- Recheck session separation, cart caps, keyboard-only checkout, stale references and retry behavior. Compare local p50 and p95 on the same host and report them separately from live evidence. Investigate any unexplained regression. Hold on failed or skipped required checks.
- Publish the candidate on captain/integration, wait for CI, then fast-forward main after review. Verify the owned Vercel workflow for the exact SHA. Record links, changes, failures and remaining risks. Use the previous verified compatible release if rollback is needed. Production checks are read-only.

## Captain foundation evidence

The local rehearsal at 04daf7c passed 66 tests, all nine catalog checksums, build, type checks, 60 lab cases, restart retention, dual seeding, the strict dessert audit, six browser scripts and seven confirmation follow-ups. Both checkout suites covered 320, 390, 768 and 1440 px. All ten recovery checks passed. The 40 first turns yielded 28 full, 12 partial and zero failures, with no changes to IDs, outcomes, tool traces, revisions, gaps or errors from the Sprint 1 reference.

The initial language diagnostic passed 8/8 English, 0/8 Hinglish and 0/8 Hindi rows. These are deliberately targeted phrases. Each failed row missed at least one field. This measures neither fluency nor general language coverage. The combined candidate passes all 24 targeted probes.
