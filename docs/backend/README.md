# B1 backend walkthrough

## Start and recover

Use Node 24, npm ci at repository root and PostgreSQL. Export DATABASE_URL securely and set APP_ORIGIN to the exact trusted web origin including the scheme and any port, without a trailing slash. DATA_DIR defaults to handoff/twiggy_genie_v1. Use an isolated disposable database with schema creation permission for tests. Never point tests or local experiments at a release database.

On the integrated branch run npm run db then npm run dev. On worker/backend the following runs the backend alone from the root.

```sh
node --import tsx --input-type=module <<'JS'
import {migrate,seed} from "./server/db/index.ts"
import {createApp} from "./server/http/index.ts"
if (!process.env.DATABASE_URL) throw Error("Set DATABASE_URL")
await migrate()
await seed()
const app = await createApp()
app.listen(3000, "127.0.0.1")
JS
```

GET /api/health checks the process. GET /api/ready checks the database version and catalog counts. On 503 inspect database connectivity, privileges and DATA_DIR. Check the handoff via (cd handoff && sha256sum -c SHA256SUMS). Migration and seed use transactions and an advisory lock. Retry after correcting a failed prerequisite. Reseeding restores authoritative catalog fields and preserves customer data. Back up before schema changes and restore a backup into a separate database for recovery.

Run npm run check and npm run backend. Tests create and drop a random dedicated schema. The SDK test connects over loopback, lists eight tools and calls each. For external diagnostics use Inspector's HTTP transport at /mcp with a temporary bearer. Never paste tokens into issues or logs. A 401 requires a valid session, 403 indicates an origin mismatch, 409 calls for refreshing state, and 422 indicates invalid input or policy rejection. Inspect error.code and error.recovery. For MCP check isError before processing structuredContent.

## Trace a request

1. server/auth/index.ts validates signup with bcrypt cost 12 or creates an isolated evaluator via POST /api/eval/token. Both return a random bearer. v1 uses in-memory browser bearers, no cookies. Only SHA-256 digests persist. Sessions expire in seven days and logout deletes one session. Each request resolves its own identity. The database transaction checks it again after locking the customer.
2. server/http/index.ts maps REST paths to call in server/commerce/index.ts. server/mcp/index.ts creates a stateless SDK server per request and uses the same call. The published output schema includes structured failures because SDK clients validate those too.
3. server/catalog/index.ts evaluates profile and request constraints together. Search excludes blocked results. Menus show eligibility and reasons. The catalog discards descriptions at seed, so embedded instructions never enter the planner. Missing labels cannot guarantee medical safety. A city-only profile uses a simulated city centre. Travel is Haversine distance at 20 km/h rounded up. Prep runs in parallel.
4. In quote, the database supplies prices. Sum integer paise, then convert to rupees. For Bengaluru at 12.95113, 77.65974, D0452 costs ₹286 and takes 19 minutes. Two exceed ₹500. Replacing it with two D0459 costs ₹456 and takes 22 minutes. The test reproduces this using real records. Never resolve duplicate names without an ID. Clear before switching stores.
5. A customer row serializes edits, address and profile changes, placement and cancellation for that owner. One revision covers policy and cart state. The cart uses one row per dish. JSONB stores addresses, immutable receipt lines and the complete preview snapshot. This simplifies consistency for small orders at the cost of more work for line-level reporting. An order stores the receipt once and updates only cancellation time.
6. Preview locks catalog rows, snapshots the bill and delivery point and returns a five-minute challenge. Placement locks the preview, recomputes the snapshot and atomically consumes it, inserts a unique receipt and clears the cart. A rollback undoes consumption too. Above ₹2,000 step one returns a new challenge derived from fresh randomness and the first secret. A repeated request_id with the same input can reconstruct that response without storing the raw challenge. External clients must obtain human approval at each step.
7. receipt derives status from database elapsed seconds. PLACED starts immediately, ACCEPTED at 15 seconds, PREPARING at 60, OUT_FOR_DELIVERY at prep completion and DELIVERED at ETA, at least one second later. Cancellation requires elapsed time under 60 seconds and is terminal.

## Walkthrough questions and exercises

- Why can two concurrent approvals create only one order? Trace customer locking, preview consumption and the unique preview constraint. Compare simultaneous calls with and without the same request_id.
- Why does a price change invalidate a preview without an edit? Inspect the deep comparison in execute and the one-paise drift test.
- Change the high-value comparison from greater-than to greater-than-or-equal locally. Predict which of the ₹2,000 and ₹2,001 tests fails. Restore the rule.
- Change travel speed locally and recompute both Royal Co ETAs before rerunning the test.

## Boundaries

Search filters apply to that request. Persist safety requirements in the profile and send tighter task budgets at preview. The v1 Edit shape cannot carry additional private chat constraints. The chat controller must enforce those before editing. A successful tighter preview caps the cart until it is emptied. This service simulates ordering and delivery. It cannot verify human intent, contact restaurants or process payments. Rate limits are per process. Plan shared rate limiting and expired-session cleanup before scaling.
