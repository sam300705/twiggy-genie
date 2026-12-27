# Deployment runbook

Only https://twiggy-genie.vercel.app is in scope. The owner reports submission. The owner confirmed organizer permission for fixes on this same URL. Keep the existing project and production alias. The production deployment ID, exact deployed commit and uptime remain unverified.

## Existing Vercel project

Check that the existing project uses sam300705/twiggy-genie, root ./ and Node 24. Keep the repository build settings. Verify the existing production DATABASE_URL without printing its value or replacing existing data. Use the secure pooled connection string with TLS enabled. No Gemini key is required. Enable Vercel system variables. APP_ORIGIN defaults to the production project URL and MCP_URL to its /mcp path. Override both for a custom domain. Keep previews isolated from production data.

The build emits web/dist and dist/app.mjs. api/index.mjs mounts the bundled Express application without a listener. vercel.json routes /api and /mcp to it. Cold start migrates and seeds missing catalog records, then caches initialization. Verify /api/ready and a fresh browser demo on the public production domain. A deployment protection page blocks MCP self-calls. Local Node smoke testing does not verify Vercel routing or hosting.

The integration branch requires migration 2. Verify it twice on a disposable copy before considering release. In an authorized rollout check the exact production alias, origin settings, deployment ID, commit, PostgreSQL connectivity and schema version. Confirm /api/ready returns JSON with ok true, then use a fresh isolated identity to exercise discovery, chat and explicit checkout. Confirm a second bearer stays isolated. Record the results without tokens or customer data. Do not change provider, publish another URL or promote a preview.
