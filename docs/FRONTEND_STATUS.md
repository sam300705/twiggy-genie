# Worker 2 · worker/frontend

**F1 integrated** in PR #2 through fe7a452. **F2 resolved on worker/frontend** in 8bf7317, PR #4 to captain/integration. Reviewed main 5d45f88, Captain 03eaf0f, backend 8239f0f and v1 baseline 194b39d (ancestor). Optional Search.price_band is additive. No dependency or contract requests.

- F2 uses location.origin for /mcp, including local HTTP. Explore demo offers editable Bengaluru simulation coordinates with explicit save. Limited mode comes from the done event. [Asset attribution](frontend/ASSETS.md) and [walkthrough](frontend/README.md).
- web/index.html is the Vite entry. Use the Captain’s integrated server and same-origin /api and /mcp. Run npm ci, npm run db against disposable PostgreSQL, npm run build and npm run dev with Node 24. Rebuild after changes.
- Current local results on 8bf7317 with integrated server 5d45f88, PostgreSQL and headless Chromium. npm run check and npm run build passed. npm run frontend passed 5/5. npm run browser passed 4/4 at 1440, 390, 320 and 768, including streamed search, chat approval and cancellation. No failures or skips in final runs.
- Additional Playwright scripts passed 2/2. tests/frontend/journey.mjs checked the local endpoint, Escape focus restoration, demo, profile, delivery point, limited mode, Royal Co 19, rejected ₹572 edit, explicit replacement, ₹456 approval, tracking and cancellation. Swept 320, 360, 390, 430, 768, 1024 and 1440 widths. tests/frontend/account.mjs checked signup, ₹2,288 separate approvals, sign-out and exactly one order after reload and login. No mock responses. [Screens](frontend/screens/) from the local journey.
- Earlier checks identified a missing favicon, dialog focus loss and a composer race during address save. Fixed and reran. Earlier transport-only CI 52150380935 failed before index.html existed. F1 Actions passed 52150797048 and 52150804699. F2 Actions 52151576544 and 52151584703 pending at handoff.
- Limitations include memory-only auth by contract, anonymous demo sessions lost on refresh, recommendation enhancement dependent on v1 list format, and no formal accessibility audit or physical-device keyboard check. Hosted deployment and Gemini untested here (Captain C1). Portal returned 403. Next integration step for Captain is to take PR #4 and verify hosted origin when available.

## F3 acknowledged · post-submission freeze

Worker 2 fast-forwarded clean worker/frontend to v1.1 reference 1c4244f81f2c8df1ceec62978e2df6d2104d80a4 after reviewing Captain a465a6a and backend 8239f0f. Public homepage GET blocked before TLS by proxy CONNECT 403. All four public checks unverified. Local regression checks pending on disposable data. No release or deployment changes.

### F3 · Ready for Captain review · issue #6

Implementation 6c2b8fac86baa993d5ccd54783f87ac9c8b38410. Reviewed main 1c4244f, Captain 861a90a then 16a49d5, backend ca774ee. Three reproduced UI fixes cover catalog retries, unavailable history and stale menus after chat. No dependency or shared contract changes.

Local final counts 27 passed, 0 failed, 0 skipped including 5 Vitest checks, 4 Captain browser widths, 1 journey, 2 account runs, 10 recovery cases, 4 C3 cases and 1 local bundle smoke check. npm run check and npm run build passed. Four public checks unverified due to proxy CONNECT 403 before TLS. [Commands, before/after results and sanitized evidence](frontend/F3.md).

Captain to review exact SHA on captain/integration and independently verify public reads from an authorized network. No production changes authorized. Preserve the submitted URL and release.

## F4 local verification on integration 1d8f30b

The local service at `http://127.0.0.1:3000` returned `{"ok":true}` on readiness. With disposable identities and system Chromium, all 24 checks below passed. No checks failed or were skipped. Screenshots went to a temporary directory.

| Check | Passed | Coverage |
|---|---:|---|
| `npm run frontend` | 5 | Stream handling, review state, high-value guard and variants |
| `npm run browser` | 4 | Chat checkout and cancellation at 1440, 390, 320 and 768 px |
| `tests/frontend/journey.mjs` | 1 | Seven widths from 320 to 1440 px, rejected edit, replacement and checkout |
| `tests/frontend/account.mjs` | 2 | Two approvals and one restored order after reauthentication |
| `tests/frontend/filters.mjs` | 2 | Stale menu unavailable, price ordering and reset with profile preserved |
| `tests/frontend/recovery.mjs` | 10 | Keyboard focus, budget and allergy, 503 recovery, interrupted placement and stale review |

Account, filter and recovery checks ran at both 390 and 1440 px. No UI defect reproduced. This run made no public requests to the previously reported submission domain. The earlier release instructions above are historical. Verify project ownership and release identity before any hosted checks.
