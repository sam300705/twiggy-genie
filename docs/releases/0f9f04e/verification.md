# Production checks for 0f9f04e

Vercel deployment dpl_E6Ry9Qbabuh4R2GYPPfRe4h3xvu1 served https://twiggy-genie-sam300705.vercel.app with a readiness header matching GitHub main. The client bundle filenames matched the local build. Health, readiness, MCP method restrictions and anonymous POST rejection passed.

The 40 fresh first-turn sessions ran in limited mode. Cases 4, 17, 24, 31 and 38 moved from partial to full. No full case regressed. See results.json for timing, candidate IDs and tool traces.

| Separate check | Result |
| --- | --- |
| Explicit cart review | 1, 2, 8, 22 and 36 reached a bill with the original selection. For 15 and 29 the simulated customer explicitly broadened the unavailable choice. All seven confirmed that plain yes did not place an order. |
| Chromium | Simulated checkout and cancellation passed at 1440, 390, 320 and 768 px. |
| MCP SDK | Eight tools passed across two identities. Verified cart isolation, budget and soy exclusions, tracking and cancellation. |
| Local regression | 47 automated tests and 60 practice cases passed. Fault injection, restarts and account recovery were tested locally only. |

Remaining first-turn limitations include those seven approvals, a ten-serving request capped at ₹400, a missing restaurant, one soy-free Chinese request without a verified choice and two dessert requests with no qualifying inventory.
