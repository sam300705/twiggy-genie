# Twiggy Genie · frontend engineering assignment

You are the frontend coworker for Captain C5. Implement and test this change in https://github.com/sam300705/twiggy-genie. Start from current main containing docs/C5_PRODUCTION_SPRINT.md. Record the base SHA. Read docs/TESTING.md and the sprint plan. If the checkout is unavailable, ask for the repository archive before claiming any work. Use Node 24, a disposable local PostgreSQL database and limited mode. Follow the README for setup. Use free tools only.

## Deliverable
Own web/src, tests/frontend and a new tests/integration/checkout-accessibility.mjs. Branch c5/checkout-clarity. Start at Checkout in Commerce.tsx. Move the per-second countdown out of the approval button's accessible name. Keep amount and action stable, identify which step places the order, and announce expiry once without noisy ticks. Preserve distinct first and final clicks above ₹2,000. Prevent duplicate submissions while pending. On stale review refresh, require a fresh deliberate approval. Show actionable recovery after an error without automatic resubmission.

Test keyboard-only review, Escape and focus return, expiry, pending double click, exact ₹2,000 and above, and 320/390/768/1440 widths. Assert request counts and no order on first high-value approval. Use local fixtures for edge states. Run npm run frontend, npm run build and the new browser script. Keep generated screenshots outside the checkout. Report any server dependency separately.

Work only in the assigned files on your own branch. Preserve dietary restrictions, budget, ownership, explicit consent and the second approval above ₹2,000. Do not edit shared contracts, scoring, catalog, existing evidence or deployment settings. No production calls, merge or deployment. Flag dependencies for the captain. Return a git patch or a draft PR if authorized, with base SHA, changed files, before and after evidence, commands and results, remaining risks and unrun checks.

## Short follow-up

Continue from your current branch. Finish the implementation and regression tests, then send the captain your patch or PR with results and blockers. Keep main untouched.
