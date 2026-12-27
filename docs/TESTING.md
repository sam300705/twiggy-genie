# Test runbook

Export a disposable local DATABASE_URL. Use Node 24 in the root. Run npm ci, npm run check, npm test and npm run build. Backend tests create isolated PostgreSQL schemas. Never use production credentials. npm run lab starts a private loopback service, creates a fresh schema and removes it after the run. Its simulated quota response and transport delay are test-only.

For browser tests start the app as in README. Install Chromium through Playwright if /usr/bin/chromium is absent. Run npm run browser in a second shell. It exercises four widths with fresh demo identities. For the extended account and responsive scripts see [frontend instructions](frontend/README.md). These require 127.0.0.1 as the configured host, including APP_ORIGIN and MCP_URL.

npm run eval uses the configured origin and writes eval/results.json and eval/results.md. npm run practice writes eval/practice.json and leaves fault-injection cases unrun. npm run lab writes eval/lab.json with all four batches. Each creates simulated records. Use a clean test service, respect rate limits, and leave Gemini settings blank to reproduce limited mode.

For 401 obtain a fresh session. For 403 check the exact origin. For 409 reload the cart and generate a new review. For 422 inspect the rejection reason before changing a constraint. For 503 inspect migration, seed counts and DB connection. If chat fails with working REST, verify the trusted server can reach its own /mcp and /api/profile. If the UI is stale, rebuild web/dist.
