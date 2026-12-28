v1 POST /api/chat ChatInput, streaming fetch text/event-stream. event field is Events key, data one JSON payload of corresponding type, blank line terminator. Append text fragments. Refresh cart/orders after interruptions. Render Review and send {approve:confirmation_id} only on dedicated click. Discard review after edits, expiry or approval. Never retry placement automatically.

## Session filters in integration

Recognized dietary restrictions, allergen exclusions and rupee limits persist across turns for the same bearer. Searches, menus, edits and checkout share them. Chat can narrow the effective profile. A larger budget or less restrictive diet in later text cannot relax it. Use the exact standalone message `reset search` to clear temporary limits and candidate references. Saved profile preferences, the existing cart and any cap set during preview remain intact. Changing filters invalidates outstanding reviews for the owner. Ask for a new review.

The Profile API returns saved preferences. Session-only filters expire with the bearer. Time, spice, dish names and desired quantity remain specific to each query. For persistent allergies, set Profile explicitly. Natural-language parsing cannot reliably infer every restriction.

## Sprint 3 optional event

The typed meal_suggestions event is reserved for the meal planner. See the [event contract](sprint-3/CONTRACT.md). The foundation defines its shape. Clients must still handle turns with no such event.
