# Sprint 6 checkout and order tracking

Base `6acb35da7a6eac50396e30f235c45af67d1fa4ab`. This report covers the frontend work in the shared captain checkout.

The Orders view follows the five-stage timeline in the [master blueprint](../MASTER_BLUEPRINT.md) and the cancellation boundaries in the two handoff research PDFs. The commerce response remains authoritative for both progress and cancellation.

- `web/src/Commerce.tsx` highlights the server review amount, destination, approval step and expiry. The approval control references the destination and stage explanation. A silent countdown uses the actual deadline, with a single status transition at expiry. If approval had focus, the recovery action receives focus. The handler rechecks the deadline before forwarding the action. No text or timer can approve a purchase.
- The order list identifies simulated delivery and shows when the last successful read completed. The current step and expected next step come from the returned status. The checkout estimate is historical, never a countdown. Cancelled receipts have no delivery timeline. Delivered receipts have no next step. Cancellation requires both the server flag and a placed or accepted status, followed by explicit confirmation of the order identifier and amount.
- `web/src/Shop.tsx` reuses the existing cart and order reads for **Refresh orders** and reconciliation. A successful cancellation response updates its own receipt before the next read. Failures keep prior receipts visible with a warning and suppress cancellation until refreshed. Recovery never resends a cancellation. The existing five-second refresh now operates only for active orders in an open, visible Orders view and pauses during requests, errors and uncertain approval outcomes.
- `web/src/style.css` adds wrapping review details, a high-contrast current stage, text labels alongside icons, and space to scroll focused content clear of the sticky action.

## Local verification

`npm run check` passed. `npm run frontend` passed 48 tests across five files with zero failures or skips. Ten component cases in `tests/frontend/order-status.test.tsx` cover stage progression independent of device time, inconsistent eligibility, terminal receipts, pending and failed reads, explicit cancellation, focus recovery and expiry. These use synthetic records and mocked confirmation in jsdom. Browser and integrated API checks are owned by the captain. No live requests, physical-device or screen-reader checks were performed by this worker.
