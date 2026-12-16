# BADUMA Codex Command 02 validation

16 December 2026. Source heads at start: main `c0df4588`, Codex `8bbdeb0c`, Arena `a0931e9`, then paired with `3980cb6`. See [draft PR #2](https://github.com/badumafoods-rgb/Baduma/pull/2) for commit references. Scope is local and isolated only.

| ID | Status | Defect, correction and actual verification | Dependency or blocker |
| --- | --- | --- | --- |
| CDX-001 | FIXED AND TESTED | Read-only catalog schema snapshot and real local PostgreSQL/PostgREST sandbox restored. All fixtures synthetic. | Hosted service parity needs staging; see sandbox setup for scope. |
| CDX-002 | FIXED AND TESTED | Settlement policy migration applied locally under actual PostgREST, covering customer, cashier, order/view employee, driver, manager, administrator and anonymous. | Hosted staging acceptance. |
| CDX-003 | FIXED AND TESTED | Order list/detail, outer null, omitted field, inner parent filtering, denial and bad relation field checked. | Arena consumes nullable object. |
| CDX-004 | FIXED AND TESTED | Driver completion and cash/transfer handover checked under actual SQL roles and RPCs. Legacy null/missing/transfer branch hardened. | Host acceptance and historical legacy receipts review. |
| CDX-005 | FIXED AND TESTED | POS client uses shift-aware close, immutable retry reference and receipt RPC. It retains the Arena touch keypad and exact-cash controls. POS table constraint adjusted. Actual PostgREST and Chromium cash sale verified. | Pair client and migration. |
| CDX-006 | FIXED AND TESTED | Static environment loader fails closed, isolates beta, and displays nonproduction state. Browser rejected absent config and beta targeting production. | Stage static config plus Edge origin, hosted smoke test. |
| CDX-007 | FIXED AND TESTED | Actual local Auth and SMTP delivered 8 digits; expiry, resend, verify, session and logout exercised. | Keep compatibility for old preview releases. |
| CDX-008 | IN PROGRESS | Local Auth/customer and staff password/session checks passed. Hosted redirects and SMTP remain unapproved. | Confirm canonical URLs, deploy staged Auth, define employee-code policy. |
| CDX-009 | BLOCKED | Local checksum and cold synthetic restore passed with counts/policy checks. No hosted recovery point or retention verified. | Owner or release operator to provide authorized backup and recovery evidence. |
| CDX-010 | IN PROGRESS | Actual pgoutput change stream delivered synthetic insert/update. Read-only hosted telemetry showed active pgoutput and wal2json slots and 35 Realtime events in 24 hours, with three disconnect and eight replication mentions. Existing subscriptions refresh on subscribe/focus and close on identity changes; stale session data cleared. | Managed Realtime WebSocket, reconnect, duplicate, expiry and health flag root-cause testing pending. |
| CDX-011 | IN PROGRESS | Concurrent duplicate sale/handover, stale tab, shift reconciliation, price rollback, scoped receipts and master report checked. Zero opening float behavior preserved. | Opening denomination entry, manual discount/void rules, employee-code and expense tests remain. |
| CDX-012 | FIXED AND TESTED | Required reason persisted with actor/timestamp; client sends it, SQL denies obsolete reject action. Concurrent and authorization cases verified. | Pair migration and client on an isolated deploy. |
| CDX-013 | OWNER DECISION REQUIRED | Pickup channel/payment/collection contract proposed. Existing driver pickup tested separately. | Confirm payment and collection rules before schema work. |
| CDX-014 | IN PROGRESS | Restricted queue and legal transitions use original orders and final bill guard; local PostgREST verified. | Arena kitchen UI and permission option; departments, priority and POS ticket routing need rules. |
| CDX-015 | IN PROGRESS | Deployed route source tested with actual local Auth/settings and synthetic OSRM. Customer order through delivery, staff distance, assigned pickup, arrival, signature, handover and odometer checked. Legacy bypass removed. | Isolated deployed route provider, transfer UI and browser signature submission remain pending; driver shift/pickup/arrival passed in Chromium. |
| CDX-016 | IN PROGRESS | Tested contracts documented for Arena, with shared files and release pairs identified. | Arena acknowledgement, wiring and remaining contracts pending. |
| CDX-017 | IN PROGRESS | Chromium isolated: customer welcome at all five widths, real OTP signup and reload, real checkout, staff login, POS receipt, driver shift/pickup/arrival and master-admin employee creation and order rejection. | Kitchen UI, driver signature form, Realtime and additional viewport flow coverage remain. |
| CDX-018 | BLOCKED | Local beta packaging contract, staff origin configuration and rollback checkpoint documented. | Isolated hosted project, staging operational validation and recovery evidence required. |

Core suite commands are in [sandbox setup](SUPABASE_SANDBOX_SETUP.md). The application and Auth databases are separate local test databases. No production customer, order or financial record access, configuration change, publication, production migration or merge was used.
