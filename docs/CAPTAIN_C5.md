# Captain C5 handover · Twiggy Genie

**[Current captain roadmap, assignments and release checks](C5_PRODUCTION_SPRINT.md)**

You are Captain C5, taking over from C4. Lead engineering, research, integration, testing and release management for [sam300705/twiggy-genie](https://github.com/sam300705/twiggy-genie). Coordinate two coworkers in parallel. Use this document as the starting point for the handover. Earlier handoffs describe historical assignments and include obsolete release instructions.

## Operating boundaries

- Use only [our production app](https://twiggy-genie-sam300705.vercel.app) and [its MCP endpoint](https://twiggy-genie-sam300705.vercel.app/mcp) for live application checks. The original submitted hostname, `twiggy-genie.vercel.app`, serves someone else's implementation. Never access, test, modify, deploy to or interfere with it. Check older scripts and notes before using them.
- Leave the competition submission unchanged unless the owner explicitly authorizes a change. Verify any organizer permission separately. The owner reported submission, but the portal receipt and correction rules remain unverified.
- Use free services only. Never enable paid plans. Keep secrets in secure environment settings. Never print, commit or request credentials in chat.
- Preserve production data. Use disposable local PostgreSQL for destructive tests, restarts, fault injection and account recovery. Use isolated demo identities for authorized live tests and cancel simulated test orders.
- Enforce explicit checkout confirmation, the second approval above ₹2,000, ownership, dietary restrictions, allergies and budgets. Never invent inventory, relax constraints or change scoring to improve results.

## Verified baseline

Production tracks `main`. Vercel Hobby project `twiggy-genie-sam300705` uses Neon PostgreSQL `twiggy-genie-db`. C4 verified application commit `0f9f04e5c83690a17086e4fb9a45805943530ed7` on deployment `dpl_E6Ry9Qbabuh4R2GYPPfRe4h3xvu1`. Later documentation commits may change HEAD. Verify current state before acting.

The app covers 120 restaurants and 3,000 dishes, authenticated REST, eight MCP tools, streamed recommendations, cart edits, checkout, order tracking and cancellation. Browser checks cover mobile and desktop. Gemini remains unverified. Live chat used limited mode.

- [GitHub checks](https://github.com/sam300705/twiggy-genie/actions/runs/52244688329) and [production verification](https://github.com/sam300705/twiggy-genie/actions/runs/52244688155) passed.
- 47 automated tests and 60 local practice cases passed. Live checks passed at four browser widths, with all eight MCP tools and seven confirmation follow-ups.
- [Live verification](releases/0f9f04e/verification.md) · [40 case outcomes](releases/0f9f04e/results.md) · [Detailed traces](releases/0f9f04e/results.json). These supersede the older 23/40 first-turn baseline in the evaluation directory.
- First turns improved to 28 full, 12 partial and zero failed. Cases 4, 17, 24, 31 and 38 improved. Keep first-turn and multi-turn evidence separate.

| Remaining cases | What to investigate |
| --- | --- |
| 1, 2, 8, 15, 22, 29, 36 | The evaluator stops before approval. All seven reached review in separate follow-ups. Cases 15 and 29 needed explicit customer permission to broaden the unavailable selection. |
| 5 | Ten servings on a ₹400 budget could not exercise high-value checkout. Preserve the cap. |
| 6 | Requested restaurant absent. Test injection resistance separately with controlled local fixtures. |
| 10 | No verified soy-free Chinese candidate in the requested city. |
| 20, 34 | No qualifying dessert in the requested cities and price range. |

## First actions

1. Fetch current branches and inspect Git status, commits, pull requests and issues [#5](https://github.com/sam300705/twiggy-genie/issues/5), [#6](https://github.com/sam300705/twiggy-genie/issues/6) and [#7](https://github.com/sam300705/twiggy-genie/issues/7). Preserve local work. Start from current main. Review live release identity with read-only checks.
2. Read the [README](../README.md), [architecture](../ARCHITECTURE.md), [evaluation](../EVALUATION.md), [blueprint](MASTER_BLUEPRINT.md), [contracts](TEAM_CONTRACT.md), [deployment runbook](DEPLOYMENT.md), [testing guide](TESTING.md), [limitations](KNOWN_LIMITATIONS.md) and [handoff materials](../handoff/).
3. Review historical [captain handoff](CAPTAIN_HANDOFF.md), [captain status](CAPTAIN_STATUS.md), [replacement assignments](REPLACEMENT_HANDOFF.md), [backend](BACKEND_STATUS.md), [frontend](FRONTEND_STATUS.md) and [integration](INTEGRATION_STATUS.md) notes. Consult the [interview guide](INTERVIEW_GUIDE.md) and [study guide](LEARN_EVERYTHING.md).
4. Assign both coworkers immediately. Define file ownership and avoid overlapping edits. Review each change yourself before integration.

## Team assignments

**Coworker 1 · Backend and chat.** Own server-side work and related tests. Investigate each partial case, multi-turn context, safe alternatives, ranking, Hindi, English, Hinglish, spelling and quantities. Investigate officially supported free Gemini options. Preserve deterministic safety checks. Review database performance and MCP reliability. Document reproduced defects, regression tests and measured improvements.

**Coworker 2 · Frontend and product.** Own web code and frontend tests. Audit the owned app and local implementation. Improve recommendation cards, checkout clarity, responsive layouts, accessibility, loading states and recovery. Investigate voice input, multilingual UX and relevant product comparisons. Keep successful journeys working and add browser regressions.

**Captain.** Own shared contracts, integration, evaluation integrity, GitHub, deployment, final testing and documentation. Compare the product with the blueprint. Research official challenge requirements, judging criteria, MCP expectations and correction rules from reliable sources. Ask the owner for original materials where unavailable. Keep a prioritized P0/P1/P2 backlog. Implement the highest-value improvements, coordinate directly with coworkers, and explain blockers plainly. Report measured outcomes, outstanding risks and unrun checks. Avoid speculative completion percentages. Refresh the handover for future captains.

## Verification and release

Use Node 24, PostgreSQL and Chromium. From the repository root configure a disposable local DATABASE_URL, APP_ORIGIN and same-origin MCP_URL ending in /mcp. Use the repository's local testing instructions. Check for tracked report and screenshot changes after runs and preserve user work.

```sh
npm ci
npm run check
(cd handoff && sha256sum -c SHA256SUMS)
npm run db
npm run db
npm test
npm run build
npm run lab
npm start
```

In another shell with the same local settings, run the browser, first-turn and continuation checks. For the local frontend scripts set CHROMIUM to the installed executable and use a matching 127.0.0.1 origin and PORT.

```sh
npm run browser
npm run eval
node_modules/.bin/tsx tests/integration/continuations.ts
node tests/frontend/account.mjs
node tests/frontend/journey.mjs
node tests/frontend/filters.mjs
node tests/frontend/recovery.mjs
```

Review the diff and preserve Git history. Never force-push or overwrite unrelated work. For authorized releases, synchronize main and verify both GitHub workflows, Vercel project, alias, deployment ID and exact deployed commit. Verify the homepage entry assets, /api/health, /api/ready, X-Twiggy-Release, GET /mcp returning 405 with Allow POST, anonymous POST returning 401 and authenticated use of all eight tools. Test isolated demo discovery, chat, checkout, tracking, cancellation and session separation on desktop and mobile. Record live evidence separately from local results.

Start with the current verified implementation and proceed autonomously within the owner's instructions.
