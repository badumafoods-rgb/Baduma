# BADUMA initial read-only audit — 2026-12-16

Scope: current checkout and authorized Supabase metadata/API inspection. No production data was modified. Ratings distinguish static source evidence from verified live behavior. Anything not successfully tested is not represented as verified.

## Connection and evidence snapshot
- GitHub: authenticated via `gh auth status` as `badumafoods-rgb`; origin is `badumafoods-rgb/Baduma`; current branch `arena/9bc4be5f-baduma`, base/current HEAD `c0df4588d8dcbc1c4a008530e55f7094ab908ffb`; default branch `main`. `git ls-remote` confirms main points at the same commit. The local checkout is shallow/grafted (one visible commit), with no tags or other remote branches visible. GitHub API/PR history was not obtained in this audit; the GH connection is available for follow-up.
- Supabase: connector credential validation succeeded. Exactly one accessible project matched BADUMA: `mduiomtaykqeenoohaee`, org slug/id `lumpxovbqgaymqukrclf`, region `ap-southeast-2`, Postgres 17.11, status `ACTIVE_HEALTHY`. Health API reports auth, DB, REST and storage healthy; realtime service reports healthy but `db_connected=false` and `replication_connected=false` in its details, which warrants investigation before relying on live updates.
- Cloudflare: not connected/verified. `CLOUDFLARE_API_TOKEN` is absent in this runtime; no token value was printed or requested via chat. Cloudflare connector is unsupported here. Thus account, Worker, routes, deployments, permissions and URLs are unknown. No production deployment claim can be made.
- Preview: source README names `https://baduma-ordering-preview.spiffybard257.chatgpt.site`; preview could not be fetched from the restricted network, and no Cloudflare target was independently confirmed. The ordering preview project ID supplied by owner was not independently accessible.

## Repository and execution
Static, no package manifest/build system. Root/customer/admin HTML entrypoints; plain JS/CSS, very large bundled root `index.html` (~399 KB), static food asset scripts, Supabase client integration and SQL/Edge Function artifacts. `backend/realtime.sql` is present; README/release notes state it was applied previously—live migration history corroborates related changes. No schema migrations directory, lockfile, package scripts, CI config or tags found. Only current branch and main are visible. Recent commit subject: “Move notification and sound controls into Settings.”

Commands: `node --check` on root and food JS passed; `node backend/verify-client.cjs` passed. `node backend/check-admin-ui.cjs` failed because required `dist/admin-modules.js` and `dist/realtime.js` are absent from checkout. Node cannot directly syntax-check TypeScript source (`backend/staff-admin.ts`) as plain JS; this is not a TypeScript compile test. No formal test runner/build/lint/typecheck configuration exists. No live account test was run.

## Live Supabase evidence
Project health above; migrations API lists 15 entries through `20261128095000 baduma_round_delivery_up_to_started_km`. Includes initial menu/schema, admin hierarchy, realtime order workflow, customer profiles, employee records, delivery workflow, promotions, POS delivery settlement and distance rounding. This is the applied history returned by Supabase; pending local migrations cannot be determined because repository migration files are absent. Public tables observed: admin_audit, app_notifications, baduma_driver_shifts, baduma_pos_shifts, baduma_pos_tabs, cash_settlements, categories, customer_memberships, customer_messages, customer_profiles, dining_tables, employee_records, employees, expenses, order_items, orders, payroll_entries, payroll_payments, product_variants, products, promotions, restaurant_settings, rider_locations. Storage schema tables are platform internals, not proof of BADUMA buckets.

Active Edge Functions: `baduma-delivery-route` and `baduma-staff-admin`, both JWT verification enabled (connector metadata). Auth config: email enabled, phone disabled, signup enabled, auto-confirm disabled, OTP length 8 / lifetime 3600s; site URL remains `http://localhost:3000` and redirect allow-list is empty. This is a major production configuration mismatch for hosted customer email OTP/redirects. SMTP host/sender are unset in reported auth config; delivery of real email OTP is not verified. Backups/restore capability and RLS policy definitions were not inspected; the live query only enumerated tables. No production migrations run.

## Functional classification (evidence bounded)
- Customer catalogue/cart/order: implemented in source and README; local verification script passes assertions. Live end-to-end checkout, pricing, status feed, payment/COD and OTP were not re-run. Mark implemented but untested now, not completed/verified.
- Menu/products/promotions: source and DB objects indicate implemented; actual inventory and image availability not tested.
- Admin/staff/roles: UI and Edge Function artifacts exist; release notes claim backend enforcement, but no current runtime authorization test. Implemented but untested.
- POS/shift/cash settlement: DB has POS shifts/tabs/settlements; static feature evidence only. Mandatory float/denominations, permission boundaries and financial visibility not verified.
- Kitchen workflow: orders/products and realtime artifacts exist; no separately established kitchen workflow verification. Partial/untested.
- Driver/delivery: driver shifts, rider locations, delivery function and release notes indicate route/COD/signature features. README notes route distance entered at checkout and is an estimate, GPS foreground-only; automatic mileage-based billing/background tracking are not implemented/verified. Partial.
- Notifications: alert/realtime code present; audible/browser/device workflow untested.

## Risk and blockers
P0 before hosted auth: configure correct production Site URL and explicit approved redirect URLs; verify SMTP/email OTP end-to-end without messaging customers. P0 before asserting production readiness: obtain Cloudflare audit credential; inspect hosting/deployment; validate backups/restore; check realtime replication connection. P1: run role-scoped safe live tests, inspect RLS/policies and function bodies, verify POS shift/float/reconciliation and workflow transitions. P1: establish reproducible staging/build artifact (current documented `dist` is absent; UI test cannot run). Missing external services are blocked, not necessarily broken application code.

## Prioritized backlog and ownership
1. Owner/infra: provide token through secure environment interface; grant minimum Cloudflare read/audit scope for account/Workers deployments/routes/domains and Workers observability; supply production/staging domain identifiers if not discoverable. No write/deploy rights needed for audit.
2. Arena: fetch complete GitHub PR/branch history, inspect full source/UI/data flows; reconcile SQL artifacts with live migration list; document precise RLS and workflow tests; create reproducible static `dist`/test setup without changing live configuration.
3. Arena + owner: set correct Supabase auth Site URL/redirect allowlist only after confirming domains; verify SMTP configuration via approved test inbox.
4. Codex review: complex authorization/RLS audit, POS transactional/cash controls, realtime replication and migration plan. Do not apply migrations until owner approval and verified backup/restore.
5. Owner acceptance: device tests for customer OTP, POS shared tablet/shift, kitchen queue, rider location consent/COD handover. No live tracking or customer notifications in tests.

Arena role: inspection, source-level verification, docs and routine fixes after approval. Codex role: complex backend/security/transaction review. Production deployment/migrations: blocked pending owner approval and authorized access.

## Connection matrix
| Platform | Status | Verified | Missing/blocked |
|---|---|---|---|
| GitHub | Connected | repo, identity, branch, default branch, HEAD | remote branches/PR history and write operation not tested |
| Supabase | Connected | project ref/org/region; API validation; service health; tables/migrations/functions/auth metadata | backup/restore, actual RLS policy inspection, live transaction test |
| Cloudflare | Blocked | token variable absent | account/Worker/URLs/version/permissions/expiration all unknown |

## Priority queue
P0: Cloudflare read-only connection; reconcile auth URL/allowlist and email delivery; diagnose realtime replication; verify recoverable backups.
P1: inspect RLS/RPC authorization; execute isolated user role tests; establish static packaging/test harness and restore missing `dist` build/test path; map transitions and validate POS float/close/settlement.
P2: device acceptance for customer checkout, kitchen queue/notification, driver consent/location/COD and responsive admin/POS; confirm reporting and image/data availability.

## Phase 02 verified update (2026-12-16)
Full local Git history was fetched: checkout is no longer shallow. `main` remains at baseline `c0df458`; 77 commits are visible. GitHub shows one merged PR (#1, `backend/realtime-integration` → main), no open PRs, and one additional remote branch `backend/realtime-integration` (merged). No GitHub releases or tags were returned. Versions v28–v29.2 are not evidenced in available tags/releases. Current branch is at main baseline; its only work here is audit documentation. Remote branch has not been merged into this session branch because history indicates the PR is merged and no divergence is established.

Deeper read-only database inspection found RLS enabled on all 23 public tables and 39 policies. High severity: `cash_settlements.authorized_settlement_read` is a permissive authenticated SELECT policy with predicate only checking that a corresponding order exists; it appears to expose all settlement rows to any authenticated user. Do not test by retrieving customer/financial rows. Two live functions inspected confirm POS close includes a shift check and payment/idempotency/revision controls; POS shift opening permits zero opening float. Existing app `email-auth.js` says six-digit OTP; live Auth reports length eight. These findings supersede any earlier statement that access controls/OTP are ready.

Full architecture, function inventory, frontend/backend map, role matrix, Edge Function audit, Auth and Realtime diagnostics, UI plan, testing architecture and roadmap are in the Phase 02 companion docs. This audit did not change production config or data. Cloudflare, backup/restore, SMTP delivery, full SQL function bodies, Storage buckets and browser/device behavior remain blocked/unverified.

## Phase 02 critical findings and priority
- P0/high: correct settlement read RLS policy in staging; current live predicate appears unrestricted for signed-in users (no data pulled).
- P0: auth redirect origin mismatch and OTP text length mismatch (8 server vs 6 UI); stage configuration plan only.
- P0: realtime health says replication/database disconnected; root cause not observable through current connector.
- P1: POS zero opening float currently accepted; confirm business policy and make server rule match approved requirement.
- P1: kitchen role/queue absent/unclear; order status `pickup` not represented in DB status enum; define semantics.
- P1: test script broken against current source layout; correct `dist` expectation.
- P0 external: Cloudflare hosting, actual production URL/version and rollback unknown; backup/restore unverified.
