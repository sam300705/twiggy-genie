# Deployment runbook

No deployment is attested. The organizer cutoff and reported January 31, 2027 uptime requirement could not be independently checked. No deployment ID, submitted SHA or submission URL exists in this run.

Check the current free terms, quotas, eligibility, card requirements, sleep, region and persistence with the account owner before deploying. Vercel Hobby with Neon was the first candidate. Its function routing, filesystem paths, request duration and authenticated self-calls have not been verified. The current server is a long-lived Node listener. A free Render Node web service with separate Neon Postgres is the simpler candidate if the account and uptime conditions permit it. Do not enable paid scaling or background pings.

1. Pin a reviewed commit. Use a separate empty database per environment. Configure TLS using the database provider's verified connection instructions. Supply DATABASE_URL privately. Use the exact public HTTPS origin for APP_ORIGIN and append /mcp for MCP_URL. Never derive these from inbound headers. Use the platform PORT.
2. Build with Node 24, npm ci --include=dev and npm run build. Keep dev dependencies because tsx runs the server. On the approved database run npm run db once before serving. Start with npm start. Keep automatic deployment off.
3. Check /api/ready, origin enforcement, evaluator identity isolation, all eight SDK calls, browser streaming and cancellation. Repeat after a cold start. Monitor errors without logging headers, approval IDs or private addresses. Confirm no proxy buffering, redirect or access wall on self-calls.
4. Record URL, commit, deployment ID, database schema version, tests and timestamp. Roll back using the previous pinned app and compatible schema. Freeze the judged release and isolate further work. The participant handles submission.

Optional model configuration requires an authorized no-charge Gemini API key and a model verified to support function calling. Leave both blank otherwise. No live provider or hosting credentials were available during development.
