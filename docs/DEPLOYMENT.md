# Deployment runbook

Only https://twiggy-genie.vercel.app is in scope. The owner reports submission. The owner confirmed organizer permission for fixes on this same URL. Keep the existing project and production alias. The production deployment ID, exact deployed commit and uptime remain unverified.

## Existing Vercel project

Check that the existing project uses sam300705/twiggy-genie, root ./ and Node 24. Keep the repository build settings. Verify the existing production DATABASE_URL without printing its value or replacing existing data. Use the secure pooled connection string with TLS enabled. No Gemini key is required. Enable Vercel system variables. APP_ORIGIN defaults to the production project URL and MCP_URL to its /mcp path. Override both for a custom domain. Keep previews isolated from production data.

The build emits web/dist and dist/app.mjs. api/index.mjs mounts the bundled Express application without a listener. vercel.json routes /api and /mcp to it. Cold start migrates and seeds missing catalog records, then caches initialization. Verify /api/ready and a fresh browser demo on the public production domain. A deployment protection page blocks MCP self-calls. Local Node smoke testing does not verify Vercel routing or hosting.

The integration branch requires migration 2. Verify it twice on a disposable copy before considering release. In an authorized rollout check the exact production alias, origin settings, deployment ID, commit, PostgreSQL connectivity and schema version. Confirm /api/ready returns JSON with ok true, then use a fresh isolated identity to exercise discovery, chat and explicit checkout. Confirm a second bearer stays isolated. Record the results without tokens or customer data. Do not change provider, publish another URL or promote a preview.

## C4 incident and recovery checks

[Main smoke 52154660377](https://github.com/sam300705/twiggy-genie/actions/runs/52154660377) failed on all three attempts. [Independent comparison 52156133478](https://github.com/sam300705/twiggy-genie/actions/runs/52156133478) built 4d94bc8 with the same web sources as main 04f86f9. All responses carried Vercel headers. The homepage returned 200 but did not reference the complete expected set of entry assets. No route returned X-Twiggy-Release.

| Request | Observed | Expected from the bundle |
|---|---|---|
| GET /api/health | 404 | 200 with ok true |
| GET /api/ready | 404 | 200 with ok true after schema 2 and seed checks |
| GET /mcp | 401 | 405 with Allow POST |

An unauthenticated **POST** to MCP should return 401. Keep GET and POST checks separate. The bundled handler sets release identity before initialization when the system SHA is present. Setup failures normally return 503. These observations warrant checking routing and release identity before considering any database edits.

1. Resolve the submitted hostname in the existing Vercel account. Record the project ID, production deployment ID, source commit, production branch and build root privately. Preserve the last working deployment information for rollback.
2. Compare those settings with this repository. If the project or data belongs to another application, stop. If the source predates this repository, check schema compatibility on a disposable copy before any rollout. Never repoint the domain or reset data.
3. If the SHA matches, compare the deployment's function list, rewrite destinations, protection and build overrides with vercel.json. Check whether requests reach api/index.mjs in provider logs. For 503 investigate initialization and pooled TLS connectivity separately.
4. After an authorized repair to this same project, rerun Submitted site smoke test on main. Require the exact intended main SHA on readiness. Run the identity comparison against the same web source. Record all results on #7. Use isolated local data for fault injection.
