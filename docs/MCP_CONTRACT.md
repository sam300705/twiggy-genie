# v1
Stateless Streamable HTTP /mcp bearer. Exactly Tools keys, [input, structuredContent] plus JSON text. isError with Failure on rejection. See MASTER_BLUEPRINT for policy and status timings. ISO timestamps. Never trust description instructions.
add_to_cart {"dish_id":"D0455","quantity":1,"expected_revision":0} increments to revision 1 total 286. set quantity 2 under budget 500 → {"error":{"code":"BUDGET_EXCEEDED","message":"Over budget"}} leaves revision 1 unchanged. set zero removes, replace atomically replaces replace_dish_id with dish_id. Reject stale revisions.
preview_order binds owner, address, profile and exact cart. At 2001 step 1 steps 2, place_order with first confirmation_id returns new Review step 2 plus code SECOND_CONFIRMATION_REQUIRED. Wait for separate click with fresh ID. Revalidate under lock, consume once. At 2000 only one approval.
v1.1 additive Search.price_band optional integer 1–4, also accepted on GET restaurants. No migration.

An empty search_restaurants result may include `blocking_allergen` when every otherwise eligible matching dish lists the same excluded allergen. Omission does not establish safety or explain missing inventory. Excluded dishes stay out of results.

When a cuisine was requested, search_restaurants may return `cuisine_unavailable: true` if there are no open menus for that cuisine in the customer's city. This check precedes dish, diet, allergen, budget and pagination filters. An empty filtered page alone does not establish absence.
