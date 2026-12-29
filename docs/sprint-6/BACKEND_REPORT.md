# Sprint 6 backend verification

Base `6acb35da7a6eac50396e30f235c45af67d1fa4ab`. The captain records the integrated commit and release checks. All writes here used a disposable local PostgreSQL schema.

## Independent MCP client

`tests/backend/mcp-lifecycle.test.ts` starts the application on an ephemeral loopback HTTP port. It obtains fresh bearer identities through the evaluator endpoint and connects the official TypeScript SDK 1.32.3 client with Streamable HTTP. The test uses the SDK's AJV provider against the advertised input and output schemas, including error results, and checks JSON text against structured responses. No agent wrapper, provider key or Inspector session is involved.

- All eight tool names and required input fields matched. A forged total failed validation. Search and menu agreed on the chosen dish. Cart edits and duplicate retries preserved the expected revision. Stale revisions failed.
- Another identity saw an empty cart and order list. Access to someone else's approval, tracking or cancellation returned the same response as an unknown reference. Two concurrent sends of the same explicit approval yielded one order. Cancellation agreed with tracking and REST history.
- A ₹2,002 bill required two explicit approvals. The first retry recovered the same second challenge. Consumed approvals and reuse of the first request ID for a different action failed. Retrying the final placement left exactly one order.

## Safety regression

Before the fix, removing the allergen field from one dish made the entire MCP menu fail output validation. Discovery now omits invalid rows and checkout still rechecks live metadata under lock. An explicit empty list means no allergens are listed. It does not guarantee safety.

The test altered one previously reviewed dish with eight invalid metadata variants, including missing, null, non-array, malformed, unsupported and duplicate allergen declarations, an unknown diet and a null Jain flag. Each retained the rest of the menu, hid the invalid dish from search, marked the cart ineligible and rejected direct edits, new previews and the existing approval. The order list stayed empty. A separate test verifies that malformed stored profile and session restrictions block new shopping actions while the authenticated owner can still track and cancel an existing order.

## Local results

- `node_modules/.bin/vitest run tests/backend/mcp-lifecycle.test.ts` passed all four cases in 3.05 seconds.
- `npm run check` passed.
- `npm run backend` passed all 162 tests in seven files, including the four new journeys.
- No production calls or evaluator changes. This tests local HTTP compatibility and simulated transactions only.
