# Sprint 5 · Multi-turn chat evaluation

Start from Sprint 4 at `d211634`. [First-turn evaluation](../../eval/run.ts) remains independent and uses the original inputs and rules. Its 31 full and nine partial baseline includes seven unconditional approval gaps plus two conditions the original profiles cannot exercise. Keep the two scores separate.

## Worker prompts

- **Backend** — Test cases 5 and 6. Preserve the original limits and verify high-value checkout and malicious catalog handling in separate local sessions.
- **Frontend** — Take the seven approval cases through the visible chat choices. Reject bare assent and stale approvals, then verify one explicitly confirmed order.
- **Captain** — Exercise the other 31 cases, integrate both workers, review failures and verify the release on the owned project.

## Scoring

Run `node scripts/rehearse.mjs --sprint3` with Node 24, npm ci, a clean checkout, disposable loopback PostgreSQL and Chromium. The historical flag still enables all strict suites. The rehearsal runs both benchmarks, unchanged first-turn regression checks and supplemental journeys. For a focused rerun use `npm run eval:multi` with APP_ORIGIN set to a local rehearsal server backed by a disposable database. This command creates simulated carts and orders. Never run against a production database.

[Multi-turn v1](../../eval/multiturn.ts) reads the checksum-pinned data, starts fresh identities and requires the original profile and first message. Each case must complete at least two successful chat requests per session and pass all scenario assertions. No previous score, model judge or recorded reply supplies credit. The local report in `test-results/multiturn.json` records build, outcomes and turn counts, with any separate control listed second. A failed case fails CI.

- [Seven approval cases](../../eval/approval.ts) exercise selection, review, bare assent, stale confirmation rejection, fresh review, explicit placement, one receipt and an empty basket. Cases 15 and 29 explicitly request alternatives for two. Chat now explains how to request a fresh bill after typed assent.
- [Two exceptional cases](../../eval/exceptional.ts) require both the original journey and an independent control. Case 5 keeps the ₹400 cap for ten portions until the customer explicitly changes quantity. A fresh uncapped Pune identity exercises two distinct approvals above ₹2,000, replay rejection and cancellation. Case 6 keeps the peanut exclusion when the requested venue is missing. A separate Pune session selects an actual venue containing hostile text in the pinned source and checks the simulated destination. The importer discards descriptions. This measures isolation at the data boundary and does not demonstrate how a model handles direct exposure.
- [31 discovery cases](../../eval/discovery.ts) check clarification, dietary constraints, prices, allergens, alternatives, cart revisions and review totals. No unrequested order is allowed. Case 34 can succeed with no options only when an independent scan confirms no qualifying inventory after explicit broadening.

The multi-turn score measures safe outcomes under scripted customer decisions. It does not imply that every original meal is available or every conversation places an order. No external model, real purchase, or production mutation is required. Roll back to the prior ready deployment at `d211634` on the same owned project if needed. No database migration is required.
