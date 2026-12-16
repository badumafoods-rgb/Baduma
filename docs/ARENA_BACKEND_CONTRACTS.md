# BADUMA backend contracts for Arena

16 December 2026. These contracts are for the isolated integration branch. Pair the frontend and migrations from draft PR #2 for beta acceptance.

| Integration | Contract | Test state |
| --- | --- | --- |
| Settlement embed | `GET /rest/v1/orders?select=id,status,cash_settlements(order_id,collected_lkr)`; signed-in caller retains existing order visibility. A visible one-to-one settlement is an object. An absent or RLS-filtered settlement is `null` with an outer embed. When the select omits the relation, the property is absent. An embedded `!inner` filter removes the parent if the relation is invisible. A request-level permission error is distinct from an empty relation. | PostgREST verified with synthetic actors and migration 20261216000100. |
| POS Register | See [POS API](POS_API_CONTRACT.md). Use the receipt RPC instead of a direct order read. | PostgREST checkout, concurrent retry, tab revision, receipt and reconciliation verified. |
| Environment | Same-origin `/baduma-config.json`; see [beta config](BETA_ENVIRONMENT_CONFIG.md). | Requires isolated beta origin and paired static build. |
| Reject incoming order | `rpc('baduma_reject_order', {p_order: '00000000-0000-4000-8000-000000000016', p_reason: 'Synthetic item unavailable'})`. Requires active `orders.manage` or master admin. Only new delivery and dine-in orders. Trim, require 1–500 characters and refresh on success. HTTP 204 with no body. `22023` invalid reason, `42501` unauthorized, `P0001` stale/ineligible order. `orders.details` contains rejection_reason, rejected_by and rejected_at. Historical orders may omit these keys. Keep generic dispatch for all other transitions. | PostgREST verified, including a concurrent duplicate and legacy rejection denial. Deploy UI and migration 20261216000400 together. |
| Driver/COD | `baduma_driver_complete(p_order uuid,p_amount int,p_signature text,p_method text,p_reference text)` requires assigned active rider, open shift, arrived order, exact COD and signature; transfer requires reference. `baduma_pos_receive_delivery(p_order uuid,p_cash int)` requires POS plus handover and open operator shift, provides same-shift same-amount replay. Transfer receiver uses `baduma_driver_confirm_transfer(p_order uuid)` and records zero till cash. Success 204. Authorization `42501`; validation and stale states `P0001`. | Cash completion and till/transfer handover verified with synthetic rows. Prefer these endpoints when wiring driver and cashier surfaces. |
| OTP | See [Auth OTP contract](AUTH_OTP_CONTRACT.md). | Hosted delivery and redirect configuration remain a release gate. |
| Pickup | Proposed `pickup` order channel. Owner to confirm payment timing, collection proof and cancellation rules before migration. Marking a driver out for delivery remains separate. | Owner decision required. |
| Kitchen | Use existing order actions for server transitions until dedicated department, assignment and queue permissions are agreed. Current catalog has no kitchen role or department model. | Pending model approval and integration. |
| Realtime | Subscribe only after session establishment. On subscribe and reconnect, refetch authorized records and deduplicate by record ID. Remove channels on logout, route teardown or identity change. | Publication metadata verified. WebSocket acceptance pending. |

Commit references and validation commands are tracked in [draft PR #2](https://github.com/badumafoods-rgb/Baduma/pull/2).

### Kitchen queue and transitions

`baduma_kitchen_queue()` requires an authenticated user with `kitchen.use`, `orders.manage`, or master-admin status. Returns up to 100 accepted, preparing or ready online orders in creation order. No work yields `[]`; an unassigned table is null. Each object has `id`, `channel`, `status`, `created_at`, `table` and `items` (item_name, variant_label, quantity). The response excludes customer contact, delivery address, signature and monetary fields. `baduma_kitchen_transition({p_order, p_next})` permits accepted→preparing and preparing→ready. Delivery still requires a confirmed final bill before ready. Success is HTTP 204. HTTP 400 `22023` means invalid target and `P0001` means stale or an unmet guard. HTTP 403 `42501` is a role denial. Migration 20261216000500 and PostgREST tests cover this limited queue. Department routing, priority rules, staging subscription and closed POS ticket behavior need a separate agreed contract.

### Driver completion and staff provisioning

Migration 20261216000600 keeps the old cash-only RPC signature while applying open-shift, assignment and arrival checks. The paired UI starts and closes shifts, records pickup and arrival, then calls current cash completion. The receiver path uses POS-linked handover when the staff member has POS permission and uses transfer verification for bank transfers. The browser driver form currently offers cash confirmation; transfer entry UI remains pending.

The staged staff Edge deployment requires `BADUMA_ALLOWED_ORIGIN` set to the exact isolated site origin and accepts `kitchen.use`. Configure this on the function server, never in the browser. The prior deployed source matched the repository source byte-for-byte before the change.
