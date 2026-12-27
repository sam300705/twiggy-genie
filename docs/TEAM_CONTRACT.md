| Owner | Responsibility and paths |
|---|---|
| Captain | Root manifest, lockfile, tsconfig, environment example, ignore rules, shared/contracts/, server/agent/, server/integration/, eval/, tests/integration/, deployment, CI, shared docs and main README |
| Worker 1 | server/auth/, server/catalog/, server/commerce/, server/db/, server/http/, server/mcp/, tests/backend/, docs/backend/, docs/BACKEND_STATUS.md |
| Worker 2 | web/, tests/frontend/, docs/frontend/, docs/FRONTEND_STATUS.md |

v1. Worker 1 push worker/backend, Worker 2 worker/frontend. Fetch origin and read captain/integration docs and own status before work. Update own STATUS with SHA reviewed, changes, tests and request IDs. No root edits. One root npm ci, Node 24, ESM .js imports, strict TS, pinned package.json. Use existing checkout. No secrets. See MASTER_BLUEPRINT for policy.
B1 backend export async createApp():Promise<Express> from server/http/index.ts (all routes except chat, no listener or catchall), export async migrate() and seed() from server/db/index.ts using DATABASE_URL, idempotent. Verify npm run backend with real HTTP SDK tests in tests/backend.
F1 web/index.html Vite root web, relative /api URLs, Vitest tests/frontend. Verify npm run frontend and npm run build.
Captain runs npm run check and npm run dev (server/integration/index.ts mounts chat and serves web/dist). Environment names in .env.example. Report incompatible assumptions before changing contracts.
