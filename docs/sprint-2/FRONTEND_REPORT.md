# Sprint 2 discovery UX handoff

Base on main was `77f0486d26a06703e65c8aede7612457619890bf`. The frontend implementation on `sprint2/discovery-ux` is `60cf45a9114e1cc95730f6ed9a19ad1afe4cba79`. The follow-up strengthens the standalone zoom test and records local results. Application code is unchanged after rehearsal.

## What changed

- `web/src/Shop.tsx` and `main.tsx` scope discovery to the in-memory session. The existing bearer client reads GET /api/search-context once after an operation and its reconciliation. Search reads can finish out of order even at the same revision. A generation check rejects superseded results. A mismatched revision, unavailable context or expired identity removes stale options. Recovery reads do not replay an edit or approval.
- `web/src/Discovery.tsx` shows city, diet, exclusions and spending room with separate saved, temporary, cart and effective amounts. Reset explicitly sends the existing reset command. Refinement examples populate an editable draft. The panel only describes limits reported by the API.
- `web/src/Recommendations.tsx`, `Commerce.tsx` and `style.css` render dish IDs, per-serving and extended prices, ETA, spice and listed allergens. The comparison dialog uses current choices in the active list, supports three selections and restores focus to the opener. Unknown allergen safety remains explicit. Selecting, removing and clearing comparisons never send cart changes.
- `tests/frontend/discovery.test.ts` covers missing caps, zero, overspend, paise, quantities and incomplete evidence. `tests/frontend/discovery.mjs` exercises a real loopback server and injects browser-local faults. This file is run separately from the captain's rehearsal.

## Verification

Node 24, local PostgreSQL 16, Chromium, limited mode. Run `npm run check`, `npm run frontend` and `npm run build`. Use a seeded disposable server on 127.0.0.1 with APP_ORIGIN and MCP_URL set to that origin and its /mcp path. Run `CHROMIUM=/usr/bin/chromium DISCOVERY_EVIDENCE=/workspace/s2/verified node tests/frontend/discovery.mjs`. The screenshots are local and outside the checkout.

The comparison check navigates by Tab, Shift+Tab, Space, Enter and Escape. It verifies the fourth choice is disabled, removal, clearing, focus return and zero writes from comparisons or message examples. A two-serving D0459 choice shows ₹228 each and ₹456 total. The test uses a separate explicit preview to set a ₹295 cart cap. Reset removes a ₹300 temporary limit while retaining the ₹500 saved limit, peanut exclusion, ₹286 cart and ₹9 remaining. A temporary search limit alone does not create a cart cap.

Failure simulations include a delayed older response at the same cart revision, a 503 context read with draft and focus retention, a dropped stream after a restriction is persisted, a late 401 from a signed-out session and a current 401. The discovery suite sends no order placement requests. The existing checkout suites cover stale 409, policy 422, pending double click, expiry, interrupted placement, single approval at ₹2,000 and separate approvals above it.

| Chromium viewport | Discovery, keyboard, network faults | Checkout and cancellation | Approval accessibility |
| --- | --- | --- | --- |
| 320 × 800 | Pass | Pass at 320 | Pass at 320 |
| 390 × 800 | Pass | Pass at 390 | Pass at 390 |
| 768 × 800 | Pass | Pass at 768 | Pass at 768 |
| 1440 × 800 | Pass | Pass at 1440 | Pass at 1440 |
| 720 × 400 at 2× | Pass | Not repeated | Not repeated |

The last row emulates 200% browser zoom on a 1440 × 800 display. The final standalone test uses a dedicated browser context, asserts viewport size and pixel ratio, and verifies stacked cards. An earlier capture with a temporary metrics override showed the desktop layout and was discarded. The 15 final PNGs in `/workspace/s2/verified` cover settings, comparison and requested quantity. No tracked evidence was replaced.

## Release rehearsal

`npm run frontend` passed 8/8. The standalone discovery script passed all five configurations, including menu comparison and recovery from empty results. Prettier checks, type checking and build passed. Vite reported ignored lucide-react module directives.

`node scripts/rehearse.mjs` exited 0 with Rehearsal complete for the implementation SHA above. Evidence directory on this machine is `/workspace/s2/twiggy-rehearsal-aX5Y5f`. The runner passed 68/68 tests, nine checksums, the strict Pune dessert audit (30/30, no extras), 60/60 lab cases, restart retention and dual seeding. All six browser scripts passed, including ten recovery scenarios and both account widths. The standalone zoom test refinement is outside the rehearsal runner.

The 40 first turns yielded 28 full, 12 partial and 0 failed. The local p50 was 93 ms and p95 was 170 ms. The Sprint 1 diff was empty across IDs, outcomes, traces, revisions, gaps and errors. All seven follow-ups reached review without automatic orders.

## Captain handoff

No new API or dependency is needed. The existing numbered text format still determines whether chat cards can be enhanced. Unrecognized prose remains text. Changes in another session become visible on the next synchronization. The server is responsible for policy and placement.

The diagnostic on this base passed 8/8 English, 0/8 Hindi and 0/8 Hinglish probes. These are editable examples only. Integrate Coworker 1's language work, run the standalone discovery suite and the strict-language rehearsal, and check the same cross-language restrictions before release. Manual screen reader testing, physical devices, native browser zoom controls, other browser engines and production were not tested. No merge or deployment was performed.
