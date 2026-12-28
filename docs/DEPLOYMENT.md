# Deployment runbook

## Separate Hobby deployment

Verified on 2026-12-28 UTC. Vercel assigned https://twiggy-genie-sam300705.vercel.app to deployment `dpl_Feh9QcdrQfFk1iaiCoGc5tMzweCZ` in `sam300705s-projects`. Node 24 built `captain/integration` commit `1d8f30b28f863b3d1b8c7d9cd427d6b4783e26a7` with the Neon production binding for `twiggy-genie-db`. This supersedes the initial build without a database.

The live release header and client entry assets matched. Health and readiness returned 200. Chromium completed chat, simulated checkout and cancellation at 1440, 390, 320 and 768 px. The MCP SDK exercised all eight tools with two isolated identities, including allergen and budget enforcement, tracking and cancellation. Anonymous MCP GET returned 405 with Allow POST and anonymous POST returned 401. All five simulated test orders were cancelled.

Production tracks main. Keep the verified integration release in its ancestry.

## Historical submission The earlier hostname serves another implementation. Its frontend matched the [source linked by that site](https://github.com/diyaitis/twiggy-genie/blob/d6863b61935675134963332fce41f2b3b3937b91/README.md), which listed the URL before our first commit. Our [initial handoff](https://github.com/sam300705/twiggy-genie/blob/a465a6a/docs/POST_SUBMISSION.md) recorded an unknown deployed SHA. The team audit found no match among 22 projects and 208 deployments. The actual portal submission remains unverified.

Leave the other project and competition submission untouched. Confirm the submission receipt and any permission to correct it separately.

## Verification

Confirm the project ID, team, Git repository, production branch, exact deployment SHA and assigned alias in Vercel. Use a dedicated database. Never reuse a different project's credentials or data.

The **Verify owned Vercel release** workflow runs after relevant main pushes or manual dispatch on main. The verifier accepts only the confirmed project origin. It refuses redirects.

The check rebuilds the client at the workflow commit, compares homepage entry assets, checks health and readiness JSON, matches the readiness release header to the commit, and checks the MCP method response. Record the deployment ID, verified SHA and URL together before sharing. Run a separate functional check with an isolated demo identity.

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
