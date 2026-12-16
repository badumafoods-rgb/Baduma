# Realtime diagnostics — 2026-12-16

## Observations
- Supabase project health reports realtime `ACTIVE_HEALTHY`, but detail payload simultaneously reports `healthy=true`, `db_connected=false`, `replication_connected=false`, `connected_cluster=0`. This may be sampled/transient health metadata, service internal detail, or actual disconnected replication. It is not enough evidence to call the subsystem working.
- Publication `supabase_realtime` contains 13 public tables: app_notifications, cash_settlements, categories, dining_tables, employees, expenses, order_items, orders, product_variants, products, promotions, restaurant_settings, rider_locations.
- All listed are RLS-enabled tables. Local `backend/realtime.sql` has idempotent publication add logic. `realtime.js` uses realtime integration and README/release documentation claims socket insert/update delivery historically, but no WebSocket check was executed in this phase.

## Impact / diagnosis
If `replication_connected=false` persists, Postgres changes may not arrive; app fallback refresh/reconnect logic may hide lost events but is not equivalent to timely notifications. The current metadata did not expose logs or replication slot state. No root cause (publication, slot, permissions, provider cluster) can be responsibly assigned yet.

## Safe follow-up
1. Re-query health at separate times and collect Realtime logs via authorized Supabase dashboard/connector tooling if available.
2. Inspect publication membership and replication slot/worker health read-only; avoid restarting services or modifying publication on production.
3. Use staging or disposable Supabase branch, synthetic row and authenticated subscriptions for table-by-table delivery.
4. Test close/reopen, token refresh, reconnect and duplicate channel cleanup; confirm periodic fallback and notification badge/sound behavior.
5. If confirmed outage, prepare provider-supported remediation and obtain owner approval before changes.

No GPS tracking or real customer notification was activated.
