# Test runbook

Export a disposable local DATABASE_URL. Use Node 24 in the root. Run npm ci, npm run check, npm test and npm run build. Backend tests create isolated PostgreSQL schemas. Never use production credentials. npm run lab starts a private loopback service, creates a fresh schema and removes it after the run. Its simulated quota response and transport delay are test-only.

For browser tests start the app as in README. Install Chromium through Playwright if /usr/bin/chromium is absent. Run npm run browser in a second shell. It exercises four widths with fresh demo identities. For the extended account and responsive scripts see [frontend instructions](frontend/README.md). These require 127.0.0.1 as the configured host, including APP_ORIGIN and MCP_URL.

npm run eval uses the configured origin and writes eval/results.json and eval/results.md. npm run practice writes eval/practice.json and leaves fault-injection cases unrun. npm run lab writes eval/lab.json with all four batches. Each creates simulated records. Use a clean test service, respect rate limits, and leave Gemini settings blank to reproduce limited mode.

For 401 obtain a fresh session. For 403 check the exact origin. For 409 reload the cart and generate a new review. For 422 inspect the rejection reason before changing a constraint. For 503 inspect migration, seed counts and DB connection. If chat fails with working REST, verify the trusted server can reach its own /mcp and /api/profile. If the UI is stale, rebuild web/dist.

## C3 multi-turn regression

On a disposable database, run npm run db to apply schema version 2. Run npm run lab. Before the 60 practice tasks, eval/retention.ts creates separate identities, excludes soy, restarts the local process, then requests cheaper rice. It checks menu eligibility, REST and MCP edits, a tighter ₹300 cap, an old approval, an unchanged cart and reset. The separate regression aborts the runner on failure. Inspect the current exit code before using any previously written JSON.

For the manual journey, choose a vegetarian profile with a ₹500 budget and peanut exclusion. Ask “rice under 300 without soy”, then “show cheaper rice at Royal Co 19”. The soy-labelled dishes must stay excluded. Send “reset search”, then “rice at Royal Co 19 under 300”. Add D0452. The ₹286 line leaves ₹14. An additional ₹228 line must be rejected.
