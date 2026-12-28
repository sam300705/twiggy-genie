# v1 /api JSON
shared/contracts/index.ts defines wire shapes. Rupees outside, integer paise inside. JSON bodies, unwrapped results. Authorization Bearer token for web (session memory), chat and MCP. No ambient cookies. Check Origin against APP_ORIGIN. Failure as per TS, 401 auth, 404 hidden, 409 stale, 422 policy.
POST /eval/token Profile → {token} only. POST /auth/signup {email,password,profile}, /auth/login {email,password} → {token}. POST /auth/logout {} → {ok:true}. GET /health and /ready public.
GET /profile and PATCH /profile Partial<Profile> → Profile. GET /addresses → {addresses:Address[]}, POST /addresses Address minus id → Address and make active.
GET /restaurants Search params and /restaurants/:id/menu → corresponding tool results. GET /cart → Cart. PATCH /cart/items/:dishId Edit (default set, path supplies dish_id) → Cart.
POST /orders/preview and /orders match preview_order and place_order. GET /orders → {orders:Order[]}, GET /orders/:id and POST /orders/:id/cancel {} → Order. POST /chat see CHAT_EVENTS.

## Search context

Authenticated GET `/api/search-context` returns `SearchContext` from shared/contracts/index.ts. The response is private to the bearer session and uses Cache-Control no-store. There is no write operation. Missing or revoked tokens return 401 and untrusted browser origins return 403.

- `profile` contains saved settings. `temporary` contains only the current session's explicit search limits and may be empty.
- `cart_budget` is the active owner-wide cart cap in rupees or null. `effective` combines the strictest diet, union of exclusions and lowest applicable budget. A missing or null profile budget means no profile cap. Keep absent values distinct from zero.
- `cart_revision` is the cart revision at read time. It is not a version of search limits. Fetch again after chat, profile, review and cart operations, including interrupted streams. Ignore superseded responses. Never authorize edits or checkout from this read model.
- Sending the existing chat message `reset search` clears temporary search limits. Saved settings and the cart cap survive. A valid empty cart clears the cart cap on the server. Never clear the cart to reset a search.

Example response after a temporary budget and allergen exclusion

```json
{
  "profile": {"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500},
  "temporary": {"budget":300,"allergens":["soy"]},
  "cart_budget": null,
  "effective": {"city":"Bengaluru","diet":"veg","allergens":["peanut","soy"],"budget":300},
  "cart_revision": 0
}
```

## Meal cart operation

POST /api/cart/meal accepts AddMeal and returns Cart. Read the [Sprint 3 contract and failure semantics](sprint-3/CONTRACT.md). This endpoint does not create a review or an order.
