# Test runbook

Export a disposable local DATABASE_URL. Use Node 24 in the root. Run npm ci, npm run check, npm test and npm run build. Backend tests create isolated PostgreSQL schemas. Never use production credentials. npm run lab starts a private loopback service, creates a fresh schema and removes it after the run. Its simulated quota response and transport delay are test-only.

For browser tests start the app as in README. Install Chromium through Playwright if /usr/bin/chromium is absent. Run npm run browser in a second shell. It exercises four widths with fresh demo identities. For the extended account and responsive scripts see [frontend instructions](frontend/README.md). These require 127.0.0.1 as the configured host, including APP_ORIGIN and MCP_URL.

npm run eval uses the configured origin and writes eval/results.json and eval/results.md. npm run practice writes eval/practice.json and leaves fault-injection cases unrun. npm run lab writes eval/lab.json with all four batches. Each creates simulated records. Use a clean test service, respect rate limits, and leave Gemini settings blank to reproduce limited mode.

For 401 obtain a fresh session. For 403 check the exact origin. For 409 reload the cart and generate a new review. For 422 inspect the rejection reason before changing a constraint. For 503 inspect migration, seed counts and DB connection. If chat fails with working REST, verify the trusted server can reach its own /mcp and /api/profile. If the UI is stale, rebuild web/dist.

## C3 multi-turn regression

On a disposable database, run npm run db to apply schema version 2. Run npm run lab. Before the 60 practice tasks, eval/retention.ts creates separate identities, excludes soy, restarts the local process, then requests cheaper rice. It checks menu eligibility, REST and MCP edits, a tighter ₹300 cap, an old approval, an unchanged cart and reset. The separate regression aborts the runner on failure. Inspect the current exit code before using any previously written JSON.

For the manual journey, choose a vegetarian profile with a ₹500 budget and peanut exclusion. Ask “rice under 300 without soy”, then “show cheaper rice at Royal Co 19”. The soy-labelled dishes must stay excluded. Send “reset search”, then “rice at Royal Co 19 under 300”. Add D0452. The ₹286 line leaves ₹14. An additional ₹228 line must be rejected.

## Release rehearsal

Use Linux, Node 24, Git, tar, sha256sum, local disposable PostgreSQL and installed Chromium. Start in the root of a clean committed checkout after npm ci. Set DATABASE_URL to a plain loopback PostgreSQL URL, using a local Unix socket host parameter if needed. Set CHROMIUM to your local Chromium executable for the frontend scripts. In the prepared cloud environment, source /workspace/.twig-pg/activate.sh and export CHROMIUM=/usr/bin/chromium.

Run `node scripts/rehearse.mjs`. The script snapshots HEAD into a temporary directory, uses existing dependencies, tests the code, creates a private schema, seeds twice and starts a local server on a random port. It runs browser suites, the isolated lab, first turns, continuations and language diagnostics. It stops its server and drops its application schema on normal completion or a caught failure. The output directory printed at startup contains local evidence, including checks.json, changes.json, eval/ results and browser captures. Keep these private and do not commit the temporary directory. A partial checks.json is not proof of completion. Require exit zero and the final Rehearsal complete message for the intended SHA.

`node --import tsx scripts/audit-language.mjs` checks 24 parser and session-limit fixtures. Each row passes only when all expected fields agree. Use --strict on that command to return failure on any mismatch. Run `node scripts/rehearse.mjs --strict-language` for backend delivery and combined Sprint 2 acceptance. The pre-language foundation and standalone frontend branch use diagnostic mode. The rehearsal includes tests/frontend/discovery.mjs and stores its captures in test-results/discovery inside the temporary evidence directory. For Sprint 3 use strict language checks and inspect every changed field against the Sprint 2 reference before release. This rehearsal does not call production.

## Sprint 3 release

Run `node scripts/rehearse.mjs --sprint3` from a clean committed checkout with a disposable loopback PostgreSQL database. This is the strict CI command. It includes both frontend suites for meal comparison and mocked voice input, the language audit, and a separate real planner journey through the built Vercel function. To repeat only the latter, run `npm run build` then `node tests/integration/meal-journey.mjs`. The journey creates and drops a private schema, starts its own HTTP service and simulates a lost cart response after the database commit. Never point these checks at production.
