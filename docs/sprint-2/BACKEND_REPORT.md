# Sprint 2 backend handover

Captain C5 can review `sprint2/language-context` against base `77f0486d26a06703e65c8aede7612457619890bf`. The implementation and test commit checked below is `496b5dff90e68988270af64c6e51c24f0d19e905`. Only this report follows it.

## What changed

- `server/agent/language.ts` and `plan.ts` normalize English, Hindi and Hinglish before parsing. They separate Devanagari numerals, money, minutes, servings, named restaurants, dish terms and lists of excluded ingredients. `nextLimits` still consumes the same parser. The captain's effective search context, saved profile and cart cap remain authoritative.
- `intent.ts` and `chat.ts` retain bounded search fields in the existing session JSON. Price or ETA refinements reuse the meal. A changed meal clears stale focus. Only canonical venue IDs persist. No new transcript, token or address storage is needed.
- References use the last displayed positions. A bare selection prompts for an explicit edit. Cart revision changes invalidate old choices. Tightened policies prevent silent ordinal substitutions. Chat rechecks selected IDs against MCP menu data before an edit. Confirmation still requires a matching review and the existing explicit approval path.
- Discovery filters before sorting. Explicit price or ETA comes first, followed by rating, price, cart venue on ties and stable dish ID. Equivalent menu lines are collapsed. The first recommendation explains its rating, listed ETA and total for the requested servings. If no dish qualifies, chat asks before widening the search.
- `tests/backend/language.test.ts` adds 35 parser, retention and ranking tests. `tests/backend/vercel.test.ts` adds nine journeys through bundled HTTP chat, real MCP and local PostgreSQL, including a child-process restart, bilingual corrections, stale and malformed references, isolation, reset under a cap, explicit replacement, ambiguous assent, a changed city and permission to broaden.

## Local validation

Node 24.22.3, disposable PostgreSQL 16 over a private Unix socket, system Chromium and limited mode. No production requests, merge, deployment or scoring changes.

| Command | Result |
| --- | --- |
| `npm ci` | Passed with the pinned lockfile |
| `npm run check` | Passed |
| `npm run backend` | 78 passed in 4 files |
| `npm test` | 110 passed in 12 files, including the backend suite |
| `npm run build` | Passed with nonfatal Vite warnings about Lucide's use-client directives |
| `node --import tsx scripts/audit-language.mjs --strict` | 24/24, up from 8/24 on base. English stayed 8/8. Hindi and Hinglish each improved from 0/8 to 8/8 |
| `node --import tsx scripts/audit-desserts.mjs --strict` | Pune 30/30, no extras. Mumbai and Hyderabad each 0/0 |
| `node scripts/rehearse.mjs --strict-language` | Exit 0 with Rehearsal complete on the implementation SHA |

The final rehearsal passed all nine checksums, both seed runs, restart retention, 60/60 lab cases and all six browser scripts. Checkout and keyboard approval passed at 320, 390, 768 and 1440 px. Both account and filter widths, the responsive journey and ten recovery checks passed. The 40 first turns returned 28 full, 12 partial and zero failed with p50/p95 of 28/55 ms. All seven continuations reached review without an automatic order. Cases 15 and 29 needed explicit permission for alternatives.

## Findings and limitations

The first rehearsal at `46f338b` exposed five failed egg-exclusion cases. Generic uncertainty handling asked for clarification despite an explicit saved conflict. The final implementation refuses the conflicting ingredient, retains the exclusion and asks about an alternative. A bundled regression covers this separately from unclear allergy statements.

Independent same-host `npm run db` and `npm run eval` runs used fresh schemas and processes for base and candidate. Both returned 28 full, 12 partial, zero failed out of 40. Local p50/p95 were 40/109 ms on base and 37/61 ms on candidate. These single runs include identity and prior cart reads, with a separate rehearsal running concurrently. They do not establish a production speedup. Mean tool calls fell from 2.125 to 1.975.

Compared IDs, outcomes, traces, revisions, gaps and errors against Sprint 1. No outcomes, revisions, gaps or errors changed.

- Cases 6, 10, 17, 24, 31 and 38 dropped one fallback search each. The requested venue or cuisine now stays in force until the customer authorizes a change.
- Cases 22 and 27 changed the sixth selection from D2490 to D2486 and D2775 to D2165 respectively. Case 27 also reversed D2759 and D2173. Cases 28, 30 and 35 reordered D2498/D2039, D0744/D0740 and D0723/D0701 respectively. All changed positions tied on rating and price. Dish ID now breaks those ties.
- Cases 1, 2, 5, 6, 8, 10, 15, 20, 22, 29, 34 and 36 remain partial. The language probes measure only targeted rules. Unsupported phrasing, ambiguous venue references and missing inventory still need clarification. Allergen labels cannot establish food safety.

Captain owns combined validation with the frontend branch and any release decision. No combined or live checks were run by this worker.
