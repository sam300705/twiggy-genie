# Captain C8 · Handoff from C7

You own Twiggy Genie in [sam300705/twiggy-genie](https://github.com/sam300705/twiggy-genie). Sprint 5 and both independent reviews are complete. This branch adds only this handoff. Fetch current main and compare it with the release below before starting a new task. Preserve newer changes and check open PRs and recent GitHub comments.

## Release boundary

- The only authorized production origin is **https://twiggy-genie-sam300705.vercel.app**. Never access, alter or deploy to the original submitted URL. Leave the competition submission untouched. Use free services only.
- At transfer, main and captain/integration both point to `6acb35da7a6eac50396e30f235c45af67d1fa4ab`. [Integration CI](https://github.com/sam300705/twiggy-genie/actions/runs/52351393283), [main CI](https://github.com/sam300705/twiggy-genie/actions/runs/52352865790) and [production verification](https://github.com/sam300705/twiggy-genie/actions/runs/52352865824) passed. The first integration attempt failed with unavailable logs. Its unchanged retry passed. [Release evidence](https://github.com/sam300705/twiggy-genie/commit/6acb35da7a6eac50396e30f235c45af67d1fa4ab#commitcomment-217597174).
- Main triggers Vercel. Keep production checks read-only. Run checkout, recovery, concurrency and fault tests only on disposable local data. Previous release for rollback is `604cae3` on the same owned project. No migration was required.

## Worker coordination

- [Plus 1 backend, issue 5](https://github.com/sam300705/twiggy-genie/issues/5#issuecomment-8159043145) delivered `4f3672e`. Broader searches preserve serving limits. Tests cover hostile descriptions and approval safety.
- [Plus 2 frontend, issue 6](https://github.com/sam300705/twiggy-genie/issues/6#issuecomment-8159041973) delivered `baced61`. Checkout returns keyboard focus to chat. CI exercises seven approval journeys at two widths.
- Both commits are already merged. C7 added delayed dictation handling, timeout recovery and serving retention for “something else”. Coordinate new work via GitHub with the base SHA, branch, file scope and required tests. The captain owns integration and release. Never force-push.

## Evidence and remaining work

The release passed 238 tests, 60 lab cases, 11 browser suites and 24 language probes. The unchanged first-turn benchmark scored **31 full, 9 partial, 0 failed**. The separate multi-turn benchmark passed **40/40** across 42 identities and 140 chat requests. Seven cases require follow-up approvals. Cases 5 and 6 require separate controls because the original budget and venue cannot exercise the target conditions. Keep these scores distinct and preserve the evaluators, checksum-pinned data and safety checks. See [scoring rules](sprint-5/README.md).

The [demo and interview guide](INTERVIEW_GUIDE.md) includes a rehearsed three-minute flow and physical-device acceptance checklist. The remaining verification gap is a real microphone and mobile screen reader. Use physical hardware only when available and authorized. Document device, browser, permission, cancellation, Hindi and English dictation, draft review and focus results. Automated accessibility scans and mocked speech passed. Live Gemini quality was not measured. No outstanding software defect was confirmed at transfer.

## Reproduction and release

Use Node 24, npm ci, Chromium and a disposable loopback PostgreSQL database. Set DATABASE_URL privately and CHROMIUM if using system Chromium. Do not rely on old temporary services. Follow [testing](TESTING.md) and [deployment](DEPLOYMENT.md). On a clean committed candidate run `node scripts/rehearse.mjs --sprint3`. This historical flag includes the latest strict suites and both benchmarks. Verify the completion SHA and compare every changed result. Keep temporary test outputs and credentials private.

For a requested change, push the reviewed candidate to captain/integration, require green CI, recheck main and worker tips and fast-forward main only after verification. Confirm main CI and the owned release workflow for that SHA, including release header, matching assets, health, readiness and MCP rejection. Record evidence and limitations on GitHub. No redeployment is needed merely to take ownership.
