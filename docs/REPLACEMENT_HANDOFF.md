> **Release hold.** The hostname in the historical notes below serves another implementation. Do not probe, deploy to or submit it. [Current release instructions](DEPLOYMENT.md) supersede earlier target and rollout instructions.

# Replacement Plus workers · Twiggy Genie

Repository sam300705/twiggy-genie. Both replacements start from tested release ae64d0c462c5b5e46eba45b64c2b3f1ed329ebf4. Earlier backend ca774ee and frontend 193a77c are already integrated. Keep their history. Never reset or push to old worker branches. These assignments supersede their branch instructions. Owner confirmed fixes at the same URL are permitted. Only the Captain promotes to main. The only public target is https://twiggy-genie.vercel.app. No new deployments, aliases, alternate public URLs, paid tools or submission edits.

Fetch origin, inspect git status, preserve local work. Track your assigned remote branch. Read docs/CAPTAIN_STATUS.md on origin/captain/integration and the matching handoff/prompts worker instructions, contracts and status. Acknowledge the new task in your own status file. Work autonomously, fetch at milestones, push your branch and open one PR targeting captain/integration for code changes. Report exact SHAs, reproduced failures, fixes and real counts, with blocked and unrun checks separate. Never expose secrets. Use Node 24, npm ci, isolated local PostgreSQL, npm run db twice, npm run build and npm run check. Use local test identities for writes. No production mutations. No changes to root configuration, shared interfaces, agent or the other worker’s code. Request cross-cutting changes via GitHub.

## B3 · Replacement Plus 1 · worker/backend-relief

Own server/auth, catalog, commerce, db, http, mcp, tests/backend and docs/BACKEND_STATUS.md. Continue issue #5. Verify C3 migration 2 with pre-existing sessions, cold start, same-token REST and MCP dietary, soy and budget rejection, reset, concurrent approvals and identity isolation. Run npm run backend and npm run lab locally. Confirm the submitted domain’s health, readiness and unauthenticated MCP response if accessible. Record the release header and distinguish network denial from deployment failure. Review Vercel quota isolation. Fix reproduced backend issues only, report any hosting prerequisites to #7. Do not repeat B1 setup from scratch.

## F4 · Replacement Plus 2 · worker/frontend-relief

Own web, tests/frontend and docs/FRONTEND_STATUS.md. Continue issue #6. Use docs/frontend/F3.md. Verify the submitted domain loads the correct app and assets if accessible. On a disposable local service with 127.0.0.1 configured, run npm run frontend, npm run browser and tests/frontend/{account,journey,filters,recovery}.mjs with Node. Retest keyboard focus, retry after 503, stale menu removal, interrupted placement reconciliation, high-value checkout and reset search on mobile and desktop. Provide sanitized evidence and fix reproducible UI issues only. Report API issues to the backend replacement and Captain via GitHub.

## C4 · Captain

Review both PRs and same-domain release evidence. Track deployment through issue #7. Local passing tests and a main push alone do not verify the public deployment. Use the saved environment settings for access and report concrete blockers.
