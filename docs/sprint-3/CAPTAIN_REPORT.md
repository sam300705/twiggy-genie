# Sprint 3 · Combined release evidence

Both coworkers worked in the same checkout starting at `8d9a269`. The captain integrated the [planner](BACKEND_REPORT.md) at `bb29347`, [browser journey and CI](../../tests/integration/meal-journey.mjs) at `663a621` and [meal comparison and speech drafts](FRONTEND_REPORT.md) at `40148d1`. The prior production build was `b11fde6`. The evaluator, dependencies, DB schema, MCP interface and original submission were unchanged.

## Try the flow

Use Bengaluru city centre, vegetarian, no exclusions, an empty cart and a ₹600 budget. Ask “rice and noodles for two under ₹600 at Royal Co 19”. Compare the options. Try “बिना सोया” to exclude soy. Reset search to clear temporary constraints, ask again and select an option. The basket opens for review. Placement still requires separate confirmation. Voice input requires a supported browser and explicit permission. Recognition may use the browser provider. Review and edit the draft before sending it.

## Local evidence

The captain ran `node scripts/rehearse.mjs --sprint3` on the committed code at `40148d1` with Node 24, local PostgreSQL, Chromium and no Gemini key. The strict rehearsal is also the GitHub checks job. The [testing guide](../TESTING.md) explains reproduction.

- Passed type checking, 219 tests, production build, nine handoff checksums, the strict dessert audit (30/30 Pune, no extras in Mumbai or Hyderabad), 60 lab cases, ten browser suites, seven approval follow-ups and all 24 language probes.
- The same-machine rehearsal on b11fde6 and this candidate both achieved 28 full, 12 partial, zero failed and 1.975 mean tool calls across 40 first turns. No differences in recommendation IDs, traces, revisions, errors, outcomes or gaps against Sprint 2. Local median and p95 were 61/122 ms previously and 39/63 ms on this candidate. Background workloads differed, so these figures do not establish a speedup.
- The independent browser journey used the bundled function, real suggestion stream, local MCP and PostgreSQL. It compared every offered line with the primary menu, including quantities, price, allergens, heat, totals and ETA. Language switches retired old cards and resetting preserved the saved profile.
- A database price change produced HTTP 409 with no edit. A double activation and a dropped response after commit produced one basket revision and no automatic retry. A nonempty cart and bare assent produced no order. Review, explicit placement, cancellation and a fresh demo login passed. Separate threshold checks cover ₹2,000 and above.
- The additional five-width UI suites use controlled stream and browser speech fixtures. The ₹514 basket edit uses real local commerce. No physical microphone, speech provider, assistive hardware, paid AI or real transactions were exercised.
- In a synthetic four-serving run with distinct eligible dishes, one 25-item restaurant took 112 ms for 15,250 combinations. Twenty took 1,863 ms for 305,000 combinations. Both returned three options. A ₹1 cap pruned all combinations. These are single local samples. The upper bound can block the Node event loop, so profile that workload before increasing the limits.

## Release and recovery

Release only after green integration CI. On main, require [checks](https://github.com/sam300705/twiggy-genie/actions/workflows/check.yml?query=branch%3Amain) and [production verification](https://github.com/sam300705/twiggy-genie/actions/workflows/production.yml) for the same SHA. Only the [owned site](https://twiggy-genie-sam300705.vercel.app) is in scope. Verify the release header, JS and CSS bytes, health, readiness and MCP GET rejection without writing production data.

For rollback, the previous ready deployment on the owned project was `dpl_FQ9bSQDDpEh3rCVV8UE4cUiZ2J6N` at `b11fde6`. In a separate local rehearsal the captain switched to that backend after adding a meal. The previous handler read the same cart, completed review, checkout and cancellation, and isolated the next login. No live rollback was performed. If needed, restore that deployment on the owned project and verify against its matching build.

Next owner should review outstanding first-turn gaps and physical-device speech behavior before expanding scope.
