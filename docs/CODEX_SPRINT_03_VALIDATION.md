# BADUMA Command 03 validation

16 December 2026. Continued draft PR #2 from `f62558b`. Verified main at `c0df458`, Arena at `3980cb6`, and the public Ordering Preview on version 27. Only backend migrations, runners and documentation were edited.

| Workstream | Verified result | Outstanding |
| --- | --- | --- |
| Hosted Auth | Free organization has one authorized production project and no preview branches. Re-ran eight-digit GoTrue mail delivery, throttling, expiry, invalid/reused codes, verification, session and logout via isolated SMTP. Chromium covered customer signup/reload, staff credentials and numeric driver username plus password. | Hosted beta reference, exact URL configuration and controlled mailbox. |
| Hosted Realtime | Synthetic order lifecycle produced WAL inserts and updates again. The production observations from Command 02 are not a managed WebSocket diagnosis. A guarded beta smoke script supports a join, tagged synthetic INSERT and reconnect read. Production-target rejection tested. | No isolated hosted login, socket, reconnect or end-to-end managed notification result yet. Run against approved beta. |
| Host and beta | Public DNS returned NXDOMAIN for `baduma.ctech.online` and an external authoritative SOA for `ctech.online`. The connected Cloudflare account has no matching zone and Sites lists no domain. | DNS owner, dedicated beta Pages project and Free Supabase project. See owner actions. |
| Recovery | Cold synthetic checksum/restore repeated with counts and settlement-policy verification. Private production-derived schema used as local input was kept out of Git. | Owner confirms backup availability/retention, secure storage and completed isolated production recovery rehearsal. |
| POS | Counted opening derived from all 13 denominations, zero accepted, no cross-user write, matching replay returns same UUID even after close. Existing RPC remains available during rollout. Verified tabs, concurrent checkout, cash/transfer, receipt, reconciliation and master-admin product totals. | Arena opening UI switch, manual discounts and voids, regular-manager report access decision. |
| Pickup | Proposed contract distinguishes customer collection from driver pickup. | Owner confirms payment and collection rules before a channel or checkout change. |
| Kitchen | Existing restricted queue and transition guards passed, including denial and ready-after-confirmed-fee. | Confirm departments, product mapping, multi-department readiness and how paid POS orders enter the queue. |
| Driver/COD | Aligned rounded meters for customer quote and staff final fee; local OSRM source exercised with synthetic routes. Added duplicate-safe completion and PNG header validation. Actual Chromium signature drawing, delivery completion and cash handover passed. Isolated PostgREST tested transfer completion and confirmation, without till cash. | Hosted route provider and transfer UI acceptance. |
| Accounts, pricing and expenses | PostgREST verified own-address write/read, denial of another account's address, role-scoped expenses and amount constraint, catalogue prices and add-ons, invalid variants/extras, active/eligible promotions and sold-out rejection. Browser verified employee creation and rejection reason persistence. | Hosted operations acceptance, manual finance rules and full department/pickup coverage. |

## Actual checks

- PostgreSQL 17.9 and PostgREST 13.0.7, **16 scenario groups passed**. New tests are in `backend/sandbox/check-integration.cjs`.
- Chromium against the pinned Arena static source with the existing paired runtime, real GoTrue and PostgREST. Passed customer sign-up and ordering, cashier sale and receipt, numeric driver login, pickup and arrival, drawn signature, cash handover, staff provisioning and order rejection.
- Local GoTrue with captured SMTP passed delivery/verification, throttling, expiration, invalid and replay handling, session and logout. No hosted inbox was contacted.
- Deployed delivery Edge v2 source against local Auth/settings and synthetic OSRM passed. Staff Edge origin rejection and staging preflight passed. No real tracking was activated.
- Cold synthetic database checksum and isolated restore passed. `node backend/tests/check-beta-target.cjs` verified the hosted runner guard.

## Migrations and rollout

- `20261216000700_baduma_counted_pos_opening.sql` adds counted opening and idempotent start alongside the legacy RPC.
- `20261216000800_baduma_confirmed_fee_rounding.sql` normalizes the customer quote and staff final billing to the same meter precision.
- `20261216000900_baduma_driver_completion_replay.sql` makes matching signed settlement retries safe and rejects malformed PNG input and mismatched retry data.

See [Arena contracts](ARENA_BACKEND_CONTRACTS.md), [owner actions](OWNER_ACTION_REQUIRED.md), and [draft PR #2](https://github.com/badumafoods-rgb/Baduma/pull/2) for commit references and approved responsibilities. Deploy approval, beta acceptance and production recovery evidence are required before applying the migrations to production.

## Hosted smoke procedure

After isolated beta provisioning, securely set `BADUMA_BETA_PROJECT_REF`, `BADUMA_BETA_PUBLIC_KEY`, `BADUMA_BETA_TEST_EMAIL`, and `BADUMA_BETA_TEST_PASSWORD` in the authorized runner. Install `@supabase/supabase-js` there and set `BADUMA_SUPABASE_MODULE` if installed in scratch. Run `node backend/scripts/check-hosted-beta.cjs` for password login and WebSocket join. For a staged synthetic order event, seed the dedicated `baduma-beta-smoke` product and variant, ensure the order will never dispatch, then add `--write-fixture-order`. This additional mode submits one order, correlates the INSERT to the request UUID, and verifies subscription recreation and catch-up read.
