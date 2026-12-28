# Captain C5 readiness checkpoint

**Captain checkpoint passed at 8f5685e. Both coworker changes still need integration and fresh verification.** This checkpoint covers application baseline `7730133` plus the captain's test and verification changes. No application logic, evaluation scoring, catalog, schema or customer data changes are included. See the [sprint board](C5_PRODUCTION_SPRINT.md) for ownership.

## Evidence from the local run

Node 24, disposable PostgreSQL 16, Chromium, limited mode. Generated reports and browser screenshots were kept outside tracked evidence.

| Check | Result |
| --- | --- |
| TypeScript, production build, handoff integrity | Passed, including all nine checksums |
| Vitest | 53 passed in eight files, including six new tests |
| Practice lab | 60 passed, zero failed or unrun. Session retention across restart passed |
| Browser | Checkout and cancellation passed at 320, 390, 768 and 1440 px |
| Fixed first turns | 40 distinct identities, 28 full, 12 partial, zero failed. All outcomes, tool traces, IDs, revisions, errors and gaps matched [the archived run](releases/0f9f04e/results.json) by case ID |
| Confirmation follow-ups | Seven reached review without automatic placement. Cases 15 and 29 used explicit alternatives |
| Local release simulation | Built assets and bundled api/index.mjs served on loopback with the baseline SHA supplied as VERCEL_GIT_COMMIT_SHA. All six probes passed. The plain dev server correctly failed the release header check |

## New regression coverage

Run `node_modules/.bin/vitest run tests/integration/checkout-race.test.ts tests/integration/release.test.ts` with a disposable DATABASE_URL after npm ci. Both suites also run in the existing integration CI step.

- The checkout test races the official MCP client and REST using the same request ID at each approval of a ₹2,002 cart. It checks identical responses, rejects reuse by another owner and replay with a fresh ID, and verifies zero orders after step one, one after step two and an empty cart. This exercises concurrent requests in one process against real PostgreSQL. Multi-region load remains untested.
- The production verifier now retrieves JS and CSS entries and checks status, MIME type and exact bytes against web/dist. A healthy homepage alone could previously hide a missing bundle or HTML fallback. Redirects remain disabled. Asset mismatch requires investigation of the deployment SHA, build and served files before release.

## Next captain

1. [Full CI](https://github.com/sam300705/twiggy-genie/actions/runs/52319683817) and [live production verification](https://github.com/sam300705/twiggy-genie/actions/runs/52319683687) both passed on 8f5685e. GitHub Actions verified the served SHA and assets despite the cloud proxy blocking direct checks. The Vercel deployment ID was unavailable. This evidence applies only to that commit. Verify each subsequent application release independently.
2. Review both worker diffs against the [sprint gates](C5_PRODUCTION_SPRINT.md). The Pune strict audit and the new accessibility journey remain open. Keep the archived evaluator and owner approval requirements unchanged.
3. Rerun the [test runbook](TESTING.md) on the combined commit. Compare per-case evidence again, keep generated files separate, and record any regressions before release.
