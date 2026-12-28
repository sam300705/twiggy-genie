> **Release hold.** The hostname in the historical notes below serves another implementation. Do not probe, deploy to or submit it. [Current release instructions](DEPLOYMENT.md) supersede earlier target and rollout instructions.

# Post-submission assignments

The owner reports submission. The only public target is https://twiggy-genie.vercel.app. Reference commit 1c4244f81f2c8df1ceec62978e2df6d2104d80a4, contracts v1.1. The actual deployed SHA is unknown. Preserve main, domain, Vercel settings and judged data. No deployment, alternate public host, paid service or submission changes. Keep proposed fixes on worker branches for review. Use isolated local data for writes.

## B2 · Worker 1 · worker/backend

Fetch origin, verify the reference and integrate it into your own clean branch without rewriting history. Acknowledge B2 in docs/BACKEND_STATUS.md. Check the submitted host’s health, readiness and unauthenticated MCP rejection with safe reads if reachable. Report a proxy denial separately from a site error. Locally start the bundled Vercel handler with a disposable PostgreSQL database. Exercise cold start, repeat seed, exact eight-tool discovery, fresh evaluator isolation, owner checks, safety, concurrent approval, restart, tracking and cancellation via SDK. Inspect production connection pooling and proxy header handling. Add regression tests under tests/backend and minimal backend fixes only for reproduced defects. Report commands, commit, results, blockers and any root configuration requests. Verify npm run check and npm run backend.

## F3 · Worker 2 · worker/frontend

Fetch origin, verify the reference and integrate it into your own clean branch without rewriting history. Acknowledge F3 in docs/FRONTEND_STATUS.md. Check the submitted homepage, assets, demo entry and MCP address without production mutations if reachable. Locally test mobile and desktop signup, streamed recommendations, interrupted stream reconciliation, stale previews, ₹500 demo with and without soy, two-click high-value approval and restored history. Check keyboard navigation and errors when the service returns 503. Add tests under tests/frontend, minimal web fixes for reproduced defects and sanitized evidence under docs/frontend. Verify npm run frontend, npm run build and the existing browser journeys.

## C3 · Captain · captain/integration

Verify public availability, inspect deployment evidence and routing, maintain the shared release freeze and review B2 and F3 by exact SHA. Own agent constraint checks, model access, evaluation and integration. Validate proposed changes independently before considering any release. No changes to the submitted version without organizer permission and owner authorization.

For each worker, update your status file with the ID, reviewed reference, pass/fail/unrun counts and next step. Push your own branch and use a PR to captain/integration for code changes. Do not commit credentials, database files or private user information. GitHub is the coordination channel. A posted task is pending until acknowledged.

## Updated authorization
The owner subsequently confirmed organizer permission for fixes at the same submitted URL. This supersedes the initial main freeze for reviewed fixes promoted by the Captain. Keep the original reference available. No worker deployments, new projects, aliases or submission changes.
