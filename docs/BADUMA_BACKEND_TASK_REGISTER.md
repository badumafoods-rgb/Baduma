# BADUMA backend task register

Updated 16 December 2026. Sources include the owner execution brief, Arena audit and Sprint 01 records at `b92b357`, authorized GitHub, Sites and Cloudflare metadata, and read-only Supabase catalogs. This branch starts from verified main `c0df458`.

| Workstream | State | Owner and acceptance check |
| --- | --- | --- |
| Infrastructure and access | GitHub read/write and Supabase metadata verified. Cloudflare account and Worker inventory verified. | Codex to verify deploy scope and rollback in isolated staging. Owner to confirm canonical production and staging origins. |
| Settlement RLS | Patch and synthetic PostgreSQL checks complete. Hosted validation pending. | Codex to test nested PostgREST reads and delivery handover against a schema-parity sandbox. |
| Database and RPCs | Verified 23 public tables, 39 policies, 32 public routines, and 15 applied migrations. Reviewed settlement policies, grants and related routines. | Codex to capture a complete schema-only baseline and verify remaining grants, constraints, indexes, RPCs, idempotency and concurrency. |
| Backup and recovery | Hosted restore unverified. | Codex and owner to identify authorized backup access and prove restore to isolated PostgreSQL 17. |
| Auth and OTP | Arena has length-compatible UI at `dc66c7a`. Arena recorded 8-digit hosted OTP, localhost Site URL, empty redirect list and unset custom SMTP. | Arena and Codex to use the current 8-digit hosted contract, keep compatibility while releases diverge, and verify customer and staff sessions, controlled-inbox delivery, recovery and redirects. Owner approves hosted settings. |
| Realtime | Publication has 13 tables. Two active logical slots were observed and recent Realtime logs exist. Application subscribe and reconnect behavior remains unverified. | Codex to use an isolated hosted project to trace order, POS, kitchen and driver events through disconnect and reconnect. Arena validates recovery UX and chime deduplication. |
| POS and reports | Existing back-end objects identified. Runtime business invariants pending. | Codex to exercise opening float and denominations, shift ownership, numeric employee codes, discount and void authorization, tabs, concurrent checkout, receipts, cash reconciliation, close and manager-only reporting. |
| Orders and kitchen | Status model identified. Kitchen department and queue schema unconfirmed. | Codex and Arena to agree assignment, rejection reason, legal transitions, department queues, ready, customer pickup and driver pickup contracts. |
| Driver and delivery | Both deployed Edge Functions are active at version 2 with JWT verification enabled. | Codex to test staff and driver auth, shifts and assignment, synthetic routes and mileage pricing, signatures, COD, transfers, handover and settlement. |
| Frontend integration | Existing static entry points and Arena contract matrix reviewed. Orders request embeds cash settlements. | Arena to accept an empty settlement relation for users outside the new policy. Codex to validate embedded response and RPC permissions in staging. |
| Release | Draft review only. Sites publication and customer-facing Worker remain untouched. | Owner to authorize production change after staging, restore and rollback evidence. |

## Settlement policy decision

The production policy delegates settlement visibility to order RLS. Master admin access stays on the existing admin policy. The new predicate limits non-admin rows to deliveries visible to the caller and requires either the assigned rider with active delivery permission or a user with handover permission for a pending or closed delivery. Customers, order-only staff and POS-only staff receive no settlement rows. Handover history for closed deliveries remains available to handover staff and excludes POS and dine-in settlements. The migration uses the existing permission resolver and does not alter write RPCs or table grants.

The isolated fixture uses catalog-derived order predicates, admin and permission function bodies, synthetic employees and orders, and an in-memory PostgreSQL 17.5 engine. The 18 checks passed. This verifies policy behavior and reapplication on the fixture. Hosted PostgREST, Realtime, the remaining RPC paths and production backup restore are still pending.

Run the fixture without a hosted connection.

```sh
npm install --prefix /tmp/baduma-pg @electric-sql/pglite@0.3.15
BADUMA_PGLITE_MODULE=/tmp/baduma-pg/node_modules/@electric-sql/pglite node backend/tests/check-settlement-rls.cjs
```
