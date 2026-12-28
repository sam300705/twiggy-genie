# Twiggy Genie

**[Sprint 5 demo and interview guide](docs/INTERVIEW_GUIDE.md)** · [Two evaluation methods](docs/sprint-5/README.md) · [Release checks](https://github.com/sam300705/twiggy-genie/actions/workflows/production.yml)

**[Sprint 3 results and release checks](docs/sprint-3/CAPTAIN_REPORT.md)**

**[Sprint 3 · Meal planning, assignments and release checks](docs/sprint-3/README.md)**

[Captain C5 handover and release evidence](docs/CAPTAIN_C5.md)

A food concierge for a simulated Indian delivery marketplace. Plan a meal for 2–10 people, compare up to three options and add one complete meal to an empty cart. Type in English, Hindi or Hinglish, or review a voice draft in a supported browser. Browse 120 restaurants and 3,000 dishes, edit a cart in chat, and approve an itemized bill. REST and eight MCP tools share the same PostgreSQL checkout. There are no real deliveries or payments.

![Twiggy Genie home](docs/screens/home.png)

**Status** — Tested locally with Node 24, Chromium and PostgreSQL. Gemini is optional and unverified. The reported submission URL serves a different implementation. The [separate deployment](https://twiggy-genie-sam300705.vercel.app) passed live checkout and MCP checks. See [release evidence](docs/DEPLOYMENT.md). [Evidence](EVALUATION.md) · [Limitations](docs/KNOWN_LIMITATIONS.md) · [Screens](docs/frontend/screens/)

## Run

Use Node 24 and an empty local PostgreSQL database. From the repository root, copy .env.example to .env if absent, set DATABASE_URL privately and keep APP_ORIGIN and MCP_URL on the same origin. The local defaults use port 3000. No API key is needed for limited mode.

```sh
npm ci
(cd handoff && sha256sum -c SHA256SUMS)
npm run db
npm run build
npm start
```

Open the configured origin. Rebuild after web changes. The server checks the seed through GET /api/ready. For a test database export DATABASE_URL in the shell before running npm test. [Testing and troubleshooting](docs/TESTING.md)

## Try the ₹500 journey

1. Choose **Explore demo**, save the simulated Bengaluru point at 12.95113, 77.65974 and set vegetarian, peanut exclusion and a ₹500 budget in Profile.
2. Ask “Spicy rice at Royal Co 19 within 25 minutes”. Compare dish IDs, heat, soy labels and ETA. Say “add the milder one”. D0452 is ₹286. Close the bill without confirming.
3. Say “make it two”. ₹572 exceeds the cap. The cart stays unchanged. Say “switch to two Specials”. Two D0459 servings cost ₹456, leaving ₹44. Review the new destination, ETA and amount. Use the dedicated confirmation button.
4. Open Orders to track or cancel within the first minute. Repeat with soy excluded to check the refusal. These are simulation rules. Always check food allergies with the restaurant.

## Connect an MCP client

Create a fresh evaluator using POST /api/eval/token with JSON `{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}`. The response contains only a token. Configure Streamable HTTP at the same origin’s /mcp with the Authorization header set to Bearer followed by the token. Use HTTPS outside local development. Keep credentials private. Use tools/list, then search_restaurants and get_menu. See [the contract](docs/MCP_CONTRACT.md) and [official SDK example](tests/backend/backend.test.ts). External clients must collect human consent for each approval.

[Architecture](ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [AI disclosure](docs/AI_USAGE.md) · [20-minute walkthrough](docs/INTERVIEW_GUIDE.md) · [Study guide](docs/LEARN_EVERYTHING.md) · [Original blueprint](docs/MASTER_BLUEPRINT.md)
