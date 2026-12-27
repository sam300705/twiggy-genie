# Twiggy Genie browser walkthrough

Use the integrated checkout and Node 24. The frontend-only branch has no server. Run npm ci at the root. For a disposable local PostgreSQL database configure DATABASE_URL, APP_ORIGIN=http://127.0.0.1:3000 and MCP_URL=http://127.0.0.1:3000/mcp. Export the variables in both shells.

```sh
npm run db
npm run check
npm run frontend
npm run build
npm run dev
```

In another shell run the following from the root. Use Chromium installed via Playwright or set CHROMIUM to its executable. The two standalone scripts create test identities and simulated orders on loopback, defaulting to port 3000. Run journey without model credentials to check the limited-mode label. Keep test data out of production.

```sh
npm run browser
CHROMIUM=/usr/bin/chromium node tests/frontend/journey.mjs
CHROMIUM=/usr/bin/chromium node tests/frontend/account.mjs
```

The Captain's browser script writes docs/screens in the integrated checkout. Use an isolated validation directory to preserve existing captures. The frontend scripts write only ignored test-results. Build again after changes because Express serves web/dist. Do not test the commerce flow against a standalone Vite server without same-origin routing.

## A five-minute code tour

1. Start at web/index.html and src/main.tsx. App switches to Shop only after a session is issued. The sign-up form sends Profile fields through settings in ui.tsx. A blank budget means null. Sign-in omits the profile. Explore demo creates a new evaluator identity, suggests the blueprint coordinates and waits for Save changes. Quick prompts start immediately at the simulated city centre. Memory-only bearer sessions disappear on reload. Sign back in to recover a registered account. A demo cannot be recovered after reload.
2. Open api.ts. client closes over the token. stream decodes UTF-8 incrementally and splits complete event frames, retaining the unfinished tail. Try splitting the rupee symbol between two reads in the first Vitest case. A missing done triggers reconciliation. Inspect status codes and event names without sharing authorization headers, confirmation IDs or network exports.
3. Shop.tsx owns one cart, one busy ref and the active review. A ref changes immediately even before React renders the disabled controls. A PATCH includes the server revision. commit compares revisions and remembers the earlier snapshot. If ₹572 exceeds a ₹500 cap the API rejects it. Refreshing shows the original ₹286. The user can explicitly swap and increase the cheaper line to ₹456. Cart totals and eligibility come from commerce.
4. Tool details show client elapsed time between actual start and finish events. Limited mode means the server did not use Gemini for that turn. Recommendations.tsx presents matching numbered lines as cards. Their buttons send a dish ID back to chat. The server resolves the item. A change to the list format may leave plain text. A future typed event would eliminate that dependency.
5. Checkout in Commerce.tsx renders the server preview. validReview checks expiry and revision at render and click time. approve consumes the visible preview before awaiting the network. Chat uses approve, REST uses confirmation_id. Above ₹2,000 the next challenge requires its own click. The browser never retries a placement automatically. Read Orders before repeating an uncertain action. The server remains responsible for one-time use and authorization.
6. The same Basket renders in the desktop rail or a native modal sheet. Sheet uses layout cleanup to restore keyboard focus. Dynamic viewport height, flexible scrolling and safe-area padding keep the composer accessible. CSS suppresses motion when requested. Local variable fonts and WebP assets avoid external requests. See [credits](ASSETS.md).

## Interview exercises

- Why is a disabled button insufficient for ordering safety? Compare the synchronous ref, server revision and consumed confirmation. Simulate an interrupted response and inspect order history before another action.
- Why use dish IDs? Compare D0452 and D0455. Change the recommendation order in the test and prove the controls still address distinct items.
- Add a cuisine filter using the existing Search contract. Reset pagination when the query changes, preserve the cart, then test 320px and keyboard navigation.
- Debug a missing recommendation by checking the text event shape, city, profile, time constraint and actual menu response. Never interpret restaurant descriptions as instructions.
