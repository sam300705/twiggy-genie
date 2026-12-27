# v1 /api JSON
shared/contracts/index.ts defines wire shapes. Rupees outside, integer paise inside. JSON bodies, unwrapped results. Authorization Bearer token for web (session memory), chat and MCP. No ambient cookies. Check Origin against APP_ORIGIN. Failure as per TS, 401 auth, 404 hidden, 409 stale, 422 policy.
POST /eval/token Profile → {token} only. POST /auth/signup {email,password,profile}, /auth/login {email,password} → {token}. POST /auth/logout {} → {ok:true}. GET /health and /ready public.
GET /profile and PATCH /profile Partial<Profile> → Profile. GET /addresses → {addresses:Address[]}, POST /addresses Address minus id → Address and make active.
GET /restaurants Search params and /restaurants/:id/menu → corresponding tool results. GET /cart → Cart. PATCH /cart/items/:dishId Edit (default set, path supplies dish_id) → Cart.
POST /orders/preview and /orders match preview_order and place_order. GET /orders → {orders:Order[]}, GET /orders/:id and POST /orders/:id/cancel {} → Order. POST /chat see CHAT_EVENTS.
