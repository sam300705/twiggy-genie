# Meal comparison and voice drafts

The frontend started from `8d9a2691b87c0a06829ac35aa9a790efe57bd355`. The captain integrates this shared checkout and records the candidate SHA and full rehearsal separately.

## Customer experience

- `web/src/Shop.tsx`, `Meals.tsx` and `style.css` provide editable English, Hindi and Hinglish examples and a responsive comparison dialog. Typing remains available without microphone access. People, menu servings and whole-cart budgets are distinct. The app makes no claim about portion size or guaranteed allergen safety.
- Only a single typed suggestion event can supply meal actions. The consumer checks IDs, consistency, bounds, quantity, listed allergens and totals in paise. A complete stream, current search settings and an empty basket at the matching revision are required. Prose stays readable without enabling a meal action.
- Each selection reads the current cart and settings again before a single POST. If settings changed, the user must request fresh options. Reconciliation reads the current cart and orders independently of the receipt. A lost response never triggers another POST. Refresh is read-only. Approval is always a separate operation.
- `web/src/Voice.tsx` asks for explicit dictation after a privacy notice. It prefers available local recognition, supports English and Hindi, and requires a separate action to use the result as a draft. A user must still edit or send it manually. Leaving the dialog discards recognition state.

## Local verification

Used Node 24, a disposable PostgreSQL service on loopback and Chromium. Commands ran from the repository root with `PORT=3000` and `CHROMIUM=/usr/bin/chromium`. No public services or real orders were used.

- `npm run check` and `npm run build` passed. `npm run frontend` passed 35 tests including `tests/frontend/meals.test.ts`. The synthetic ₹2,000 and ₹2,000.01 checks validate the review step count, independently of meal generation.
- `node tests/frontend/voice.mjs` passed at 320, 390, 768, 1440 and 720 CSS pixels. The last viewport simulates 200% reflow at 1440×800. Recognition, permission denial, silence, unsupported browsers and late callbacks were mocked. No microphone, physical device or real browser recognition service was exercised.
- `tests/frontend/meal-browser.mjs` provides shared keyboard and viewport helpers. `node tests/frontend/meals.mjs` passed at all five viewports. It injects suggestion streams and selected faults. The comparison includes a synthetic alternative. Only the shared ₹514 fixture is submitted to the real endpoint. The tests check two lines, one revision, no orders, repeated Enter, keyboard focus, a dropped response after commit, malformed suggestions, changed settings, expired sessions and recovery. The captain's independent bundled journey covers real planner integration.

Full CI, deployment, release identity, physical keyboard and assistive technology checks were outside this worker's local verification.
