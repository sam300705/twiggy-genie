# Deployment runbook

## Vercel Hobby

Import the existing sam300705/twiggy-genie main branch from the Vercel dashboard. Select Other, root ./ and Node 24. Keep the repository build settings. In production environment variables add DATABASE_URL from an empty dedicated Neon database. Use the secure pooled connection string with TLS enabled. No Gemini key is required. Enable Vercel system variables. APP_ORIGIN defaults to the production project URL and MCP_URL to its /mcp path. Override both for a custom domain. Keep previews isolated from production data.

The build emits web/dist and dist/app.mjs. api/index.mjs mounts the bundled Express application without a listener. vercel.json routes /api and /mcp to it. Cold start migrates and seeds missing catalog records, then caches initialization. Verify /api/ready and a fresh browser demo on the public production domain. A deployment protection page blocks MCP self-calls. Local Node smoke testing does not verify Vercel routing or hosting.

No deployment is attested. The organizer cutoff and reported January 31, 2027 uptime requirement could not be independently checked. No deployment ID, submitted SHA or submission URL exists in this run.

Check the current free terms, quotas, eligibility, card requirements, sleep, region and persistence with the account owner before deploying. Vercel Hobby with Neon was the first candidate. Its function routing, filesystem paths, request duration and authenticated self-calls have not been verified. The current server is a long-lived Node listener. A free Render Node web service with separate Neon Postgres is the simpler candidate if the account and uptime conditions permit it. Do not enable paid scaling or background pings.

1. Pin a reviewed commit. Use a separate empty database per environment. Configure TLS using the database provider's verified connection instructions. Supply DATABASE_URL privately. Use the exact public HTTPS origin for APP_ORIGIN and append /mcp for MCP_URL. Never derive these from inbound headers. Use the platform PORT.
2. Build with Node 24, npm ci --include=dev and npm run build. Keep dev dependencies because tsx runs the server. On the approved database run npm run db once before serving. Start with npm start. Keep automatic deployment off.
3. Check /api/ready, origin enforcement, evaluator identity isolation, all eight SDK calls, browser streaming and cancellation. Repeat after a cold start. Monitor errors without logging headers, approval IDs or private addresses. Confirm no proxy buffering, redirect or access wall on self-calls.
4. Record URL, commit, deployment ID, database schema version, tests and timestamp. Roll back using the previous pinned app and compatible schema. Freeze the judged release and isolate further work. The participant handles submission.

Optional model configuration requires an authorized no-charge Gemini API key and a model verified to support function calling. Leave both blank otherwise. No live provider or hosting credentials were available during development.
