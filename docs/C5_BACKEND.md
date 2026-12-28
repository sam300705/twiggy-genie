# Twiggy Genie · backend engineering assignment

You are the backend coworker for Captain C5. Implement and test this change in https://github.com/sam300705/twiggy-genie. Start from current main containing docs/C5_PRODUCTION_SPRINT.md. Record the base SHA. Read docs/TESTING.md and the sprint plan. If the checkout is unavailable, ask for the repository archive before claiming any work. Use Node 24, a disposable local PostgreSQL database and limited mode. Follow the README for setup. Use free tools only.

## Deliverable
Own server/agent/plan.ts, server/agent/chat.ts and new tests under tests/backend. Branch c5/dessert-recall. Reproduce “a dessert under 150” for vegetarian Pune with tree_nut excluded. Cover the five catalog families (Gulab Jamun, Rasmalai, Fruit Custard, Chocolate Brownie, Peanut Chikki) and variants. Preserve specific dish terms. Add bounded dessert, sweets and mithai aliases, with negatives such as sweet corn. Never treat a tree nut exclusion as permission to override a separate peanut exclusion. Verify dairy, peanut, closed venue, budget, and city controls. Keep listed allergens visible and never promise allergy safety.

Prove the category predicate finds all 30 Pune rows with zero extras and zero matches in Mumbai and Hyderabad. Exercise the actual chat route separately with a local fixture where only a previously missed dessert qualifies. Check empty results explain the binding filters, ask before changing any preference, and leave the cart untouched. No hardcoded cities, IDs, benchmark numbers or ranking bypass in app code. Run npm run check and npm run backend. Run node --import tsx scripts/audit-desserts.mjs --strict before handoff. The captain will rerun it independently.

Work only in the assigned files on your own branch. Preserve dietary restrictions, budget, ownership, explicit consent and the second approval above ₹2,000. Do not edit shared contracts, scoring, catalog, existing evidence or deployment settings. No production calls, merge or deployment. Flag dependencies for the captain. Return a git patch or a draft PR if authorized, with base SHA, changed files, before and after evidence, commands and results, remaining risks and unrun checks.

## Short follow-up

Continue from your current branch. Finish the implementation and regression tests, then send the captain your patch or PR with results and blockers. Keep main untouched.
