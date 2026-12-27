# From conversation to receipt

```mermaid
flowchart LR
 UI[React] -->|bearer JSON| REST[Express REST]
 UI -->|POST and SSE| Chat[Chat controller]
 Chat -->|optional keyword proposal| Gemini
 Chat --> Client[Official SDK client]
 Client -->|Streamable HTTP| MCP[Authenticated MCP server]
 External[Independent client] --> MCP
 MCP --> Commerce[Commerce transaction]
 REST --> Commerce
 Commerce --> DB[(PostgreSQL)]
 Chat --> State[(Session state)]
```

A single Node process serves web/dist, /api and /mcp. The planner receives user text, a profile and tool outputs. Only explicit controller code can call tools. The optional provider gets customer text to propose a search keyword. It cannot submit an order or set an address. The seed removes descriptions before ingestion. Database queries bind the owner derived from session authentication.

**Reads.** The catalog uses city, open status, safety metadata, allergy labels and ingredient cues. Menu results include rejection reasons. ETA is the longest preparation time plus rounded-up spherical travel at 20 km/h. The chosen city centre is a simulation when no address was saved.

**Writes.** Each commerce transaction locks the owner before loading the cart. A caller can supply expected_revision and a request ID. An edit reconstructs and validates the proposed basket before committing. A failed edit rolls back. Prices come from catalog paise. The public boundary uses rupees.

**Consent.** Preview stores a short-lived owner-bound snapshot. Place locks the preview, checks expiry, revision and exact recalculated snapshot, consumes it once and either rotates to step two or records an order and clears the cart. The unique preview constraint adds protection. The controller stores a digest of the review it offered. A typed yes cannot reach placement. An external client can call the tool directly, so collecting actual human consent remains its responsibility.

**Recovery.** Chat serializes turns per session hash. Commerce and chat use separate transactions. A lost stream can follow a committed write. Read cart and orders before retrying. Tracking derives milestones from elapsed database time. No in-memory timer is required. See the [backend](docs/backend/README.md) and [browser](docs/frontend/README.md) walkthroughs.

**Session restrictions on the integration branch.** Migration 2 adds sessions.search_limits with an empty JSON object for existing sessions. The authenticated controller serializes chat turns and commits parsed restrictions under the customer lock before calling MCP. It keeps the strictest diet, union of excluded allergens and lowest budget. Every commerce request rechecks the session and combines the limits with the current saved profile. This also protects REST and independent MCP requests with that token. A changed restriction invalidates old owner previews, including those in other sessions. An interrupted chat can leave a stricter filter active. Send reset search to clear temporary limits. The profile and any explicit preview cap still apply.
