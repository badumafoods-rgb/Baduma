# BADUMA Master Bug Register

## Codex Command 02 evidence — 2026-12-16
| Register ID | Status | Evidence |
| --- | --- | --- |
| BAD-SEC-001 | FIXED AND TESTED in sandbox | 20261216000100 preserves parent orders and suppresses unauthorized embeds under real PostgREST. |
| BAD-POS-003 | FIXED AND TESTED in sandbox | POS RPC and receipt wired in the static client. Migration 20261216000200 repairs table checkout constraint. Chromium cash sale and receipt, PostgREST concurrency and table checkout passed. |
| BAD-ORD-002 | FIXED AND TESTED in sandbox | 20261216000400 persists required reason, actor and timestamp. Old reject invocation fails explicitly; new request tested with concurrent decisions. |
| BAD-BETA-001 | FIXED AND TESTED locally | Config loader refuses missing settings and a beta production target. Staff Edge requires a separately configured origin. Hosted staging remains pending. |
| BAD-AUTH-001 / 003 | FIXED AND TESTED locally | Real eight-digit GoTrue delivery, expiry, throttling, verification and browser signup. Hosted Auth and SMTP unverified. |
| BAD-REL-001 / BAD-RT-001 | IN PROGRESS | pgoutput insert and update emitted in sandbox. Managed WebSocket path and provider health flags remain unresolved. |
| BAD-KIT-001 | IN PROGRESS | Restricted kitchen queue/transition API exercised against PostgREST. Departments, priorities and POS routing remain open. |
| BAD-BACKUP-001 | BLOCKED for production | Local cold snapshot and restore verified. Production backup retention/access and recovery point need owner evidence. |

Updated: 2026-12-16. Tracks evidence from Phase 01/02 audit and Sprint 01. “Confirmed” means a reproducible source/config/catalogue finding; it does not imply production impact has been demonstrated by exploitation. Do not execute production write tests.

| ID | Classification | Finding / original issue | Evidence / root cause | Severity | Owner | Status / dependency |
|---|---|---|---|---|---|---|
| BAD-SEC-001 | Security risk | Settlement read policy appears to expose all settlement rows to authenticated users | Live `pg_policies`: `cash_settlements.authorized_settlement_read` predicate only checks existence of linked order; permissive policy | Critical | Codex | Open; staging migration + negative test, no production changes |
| BAD-REL-001 | Reliability risk | Realtime DB/replication disconnection reported | Supabase health metadata: `db_connected=false`, `replication_connected=false` despite ACTIVE_HEALTHY | High | Codex | Open; provider diagnostics/staging test |
| BAD-AUTH-001 | Confirmed frontend/config incompatibility | UI was six-digit-only while Supabase reported eight digits | `email-auth.js` originally hardcoded six-digit copy/pattern/maxlength; Auth metadata reports length 8 | High | Arena + Codex | FRONTEND FIXED to length-neutral 6-or-8 numeric input; final backend contract pending; no Auth setting change |
| BAD-AUTH-002 | Environment/config risk | Hosted Auth redirects may fail/return localhost | Supabase Site URL localhost:3000; redirect allow-list empty; deployed preview URL is documented | High | Owner/ChatGPT | Open; canonical production/staging URLs required; don't change Auth without approval |
| BAD-AUTH-003 | Untested external dependency | Real OTP email delivery unverified | Supabase Auth metadata reports SMTP fields unset; no controlled inbox test | High | Owner/ChatGPT | Blocked; test sender/inbox and configuration review |
| BAD-TEST-001 | Confirmed broken dev test | Admin UI harness expected absent generated artifacts | `backend/check-admin-ui.cjs` originally read `dist/admin-modules.js`/`dist/realtime.js`; application and maintained source use repository-root JS with no build step. Harness now resolves root source and renders functional component nodes in its virtual tree. | Medium | Arena | FIXED in Sprint 01; `node backend/check-admin-ui.cjs` passes |
| BAD-BUILD-001 | Incomplete tooling | No package manifest, lockfile, build/test runner or CI | Tracked root inventory; static app relies on hand-maintained files and inline compiled bundle | Medium | Arena | Open; avoid introducing build system unless needed |
| BAD-DEPLOY-001 | Blocked infrastructure audit | Cloudflare deployment/current production host unknown | No Cloudflare connector; runtime has no `CLOUDFLARE_API_TOKEN` | High | Owner/ChatGPT | Blocked; secure injection needed |
| BAD-POS-001 | Incomplete/requirements question | POS shift RPC accepts opening cash 0 | inspected `baduma_pos_start_shift` checks `< 0`; zero accepted | Medium | Codex + Owner | Confirm whether zero float is allowed before coding |
| BAD-KIT-001 | Incomplete feature / requirement | Kitchen department/role/queue not established | No separate kitchen schema/table and no kitchen role in known employee role constraint | High | Codex + Owner | Needs workflow and role definition |
| BAD-ORD-001 | Incomplete lifecycle mapping | Documented Pickup/Delivered stages don't directly map to status enum | live `orders_status_check` lists `out_for_delivery`, `delivered_pending_handover`, `closed`; no literal pickup | Medium | Codex + Owner | Clarify actual business meaning before backend changes |
| BAD-DRV-001 | Incomplete capability | Delivery distance described as checkout estimate; actual final billing needs confirmation | README/release notes and final-distance fields/RPC; no live route/delivery flow test | Medium | Codex | Confirm estimation vs final distance behavior |
| BAD-PERF-001 | Untested performance | Large inline bundle and 39 food asset scripts | root `index.html` ~399 KB; many sequential asset script tags | Low | Arena | Measure page startup before optimization |
| BAD-UX-001 | Untested UX/accessibility | Responsive, keyboard, touch, error/loading states not browser-verified | No browser automation/screenshot capability used in audit | Medium | Arena | Browser/device acceptance needed |
| BAD-BACKUP-001 | Blocked operational readiness | Backup retention and restore evidence unavailable | No backup/restore connector metadata obtained | Critical | Owner/ChatGPT | Obtain provider evidence and restore drill before changes |
| BAD-ROLE-001 | Security risk / unverified | Server-side role matrix not fully exercised | RLS enabled, policy/function source partly inspected; no authenticated negative tests | High | Codex | Open; isolated test project needed |
| BAD-EDGE-001 | Untested edge behavior | Deployed staff Edge Function/local source parity unknown | active Edge metadata; deployed bundle not cleanly decoded | Medium | Codex | Compare source/redeploy only with approval |
| BAD-EDGE-002 | Untested external dependency | Delivery route Edge Function uses OSRM/config, no safe invocation performed | deployed source has `BADUMA_OSRM_URL`, 7-second timeout and fee calculation | Medium | Codex | Validate in staging; confirm environment variable is configured by name only |
| BAD-CUST-001 | Untested functionality | Customer catalogue/cart/checkout/order history | UI scripts and RPCs exist; static client test only, no real browser/live integration in audit | Medium | Arena (UI), Codex (backend) | Staging/test accounts required |
| BAD-ADMIN-001 | Untested functionality | Admin navigation/CRUD/notification settings | modules and forms exist; harness was broken; no browser run | Medium | Arena | Root-source harness fix then verification |
| BAD-PWA-001 | Confirmed broken asset reference | Apple touch icon returned 404/missing locally | All three HTML entrypoints referenced `/icons/app-192.png`; file absent. Added PNG derived from the existing 192×192 embedded manifest artwork; no new logo art introduced. | Low | Arena | FIXED; `node backend/check-static-assets.cjs` passes |
| BAD-POS-002 | Untested functionality | POS checkout/concurrency/receipts/settlement | SQL objects and source checks exist; no runtime execution | High | Codex | Isolated staging tests |
| BAD-POS-003 | Confirmed frontend/backend integration defect | POS Record sale currently routes through order RPC that rejects POS mode | `realtime.js` `Sale` calls shared `place({mode:'pos'})`; shared place sends `baduma_place_order`; live wrapper explicitly raises for mode pos and directs caller to POS register | Critical | Codex (RPC contract), Arena (client integration after contract) | Open; shift-aware `baduma_pos_close` contract needed; no financial logic changed |
| BAD-ORD-002 | Confirmed incomplete frontend/backend contract | Reject action has no reason field | Order card invokes `dispatch(o,'rejected')`; live `baduma_dispatch_order` accepts only `(p_id,p_next,p_rider)` | High | Codex (contract), Arena (UI after contract) | Open; rejection-reason persistence/API contract required |
| BAD-CUST-002 | Incomplete feature / backend dependency | Customer checkout has no pickup selection | `menu.js` provides delivery/table only; live order channel constraint allows delivery/dine_in/pos | Medium | Owner/Codex | Open; define pickup representation before UI option |
| BAD-RT-001 | Untested functionality | Realtime reconnection/notifications/table coverage | 13 tables in publication; health detail disconnected; no websocket run this sprint | High | Codex | Staging test and service diagnosis |
| BAD-HOST-001 | Untested production state | Active production and staging versions/domains unknown | Cloudflare inaccessible, preview URL is only repository documentation | High | Owner/ChatGPT | Blocked on secure Cloudflare access |
| BAD-BETA-001 | Confirmed beta isolation blocker | Frontend is pinned to live Supabase project by source | `realtime.js` calls `createClient` with production project URL and public key literal; customer/admin screens would use that DB unless deliberately stubbed or configured otherwise | Critical | Owner/Codex (isolated backend/config contract), Arena (frontend config after approval) | Open; do not deploy beta or connect demo users to production data |

## Sprint 03 / independent UI optimization updates (2026-12-16)
Confirmed frontend repairs include `BAD-CUST-001` cart persistence, checkout duplicate-submit protection, product HTTPS image/fallback and input constraints; Admin mobile navigation, deactivation confirmations, readable captions and touch targets; POS duplicate-submit/quantity controls and cash entry UI; order screens' settlement relation null/empty handling; notification update rejection handling. Details are in `FRONTEND_DEFECT_REGISTER.md`, `SPRINT_03_VALIDATION.md`, `SPRINT_03_TASK_STATUS.md`, and `FRONTEND_OPTIMIZATION_REPORT.md`. Settlement UI does not infer a zero balance or weaken financial access controls. Browser acceptance remains outstanding. Performance analysis is source-level only; large inline image assets were observed, but no unmeasured compression/performance claim is made. Codex dependencies and remaining tasks stay open; no backend behavior changed.

## Sprint 01 evidence policy
Do not promote an item to “verified working” solely because source or an SQL function exists. Record new tests in this table with exact command and result. Production policy findings remain assigned to Codex and are not to be edited by Arena in this sprint. No real customer data or credentials should be recorded here.

## Sprint 01 updates
`BAD-TEST-001` and `BAD-PWA-001` are fixed; `BAD-AUTH-001` is fixed at frontend level pending backend length contract. Reproducible results and commands: `docs/SPRINT_01_VALIDATION.md`. The remainder of the register remains open or blocked as labelled; no live behavior is marked verified.

## Command 03 verification

| Item | Evidence | Status |
| --- | --- | --- |
| BAD-POS-001 / opening counts | Counted RPC validates a full series, accepts explicit zero, derives totals, and handles concurrent retries and retries after close. | Backend fixed locally. Arena adoption pending; old amount-only RPC remains compatible. |
| BAD-DRV-001 / route and charged distance disagree at a rounding boundary | Customer quote and staff final confirmation now both calculate from rounded meters, matching the route fee contract. | Fixed and tested locally. Hosted route-provider verification pending. |
| Driver duplicate completion and image validity | Same signed payment replay returns the original success, changed settlement conflicts, and non-PNG data is rejected. | Fixed and tested locally. Browser signature and cashier handover exercised. |
| BAD-BETA-001 / BAD-REL-001 | Authorized inventory exposes production only. Beta verification runner now rejects production and can check an explicitly isolated host. | Awaiting separate beta project; managed WebSocket acceptance pending. |
| BAD-BACKUP-001 | Repeated isolated cold snapshot checksum and restore passed; production project is in a Free organization. | Owner recovery-point and backup evidence required. |
