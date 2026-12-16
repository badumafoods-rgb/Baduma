# BADUMA Advanced Restaurant Feature Register

Updated 2026-12-16. Scope: Arena branch `arena/9bc4be5f-baduma`; source facts distinguished from Codex PR #2 contracts. **A contract on Codex's unmerged integration branch is not evidence that the migration is deployed to the current production environment.** No feature in the P0 pairing section below is auto-enabled by this Arena patch.

## Classifications
- **A — Existing feature needing UI improvement**
- **B — Existing backend feature needing frontend integration**
- **C — Independent frontend feature implementable now**
- **D — Requires Codex backend contract or paired migration**
- **E — Owner business-rule approval required**
- **F — Future / optional**

## Work completed in this command

| Feature | Class | Implementation/status | Constraints |
|---|---|---|---|
| POS locally saved product favourites and quick-add picks | C | Implemented in `realtime.js`; current browser-local selection is capped and catalogue/availability-filtered. | Per-device browser storage only, not staff accounts or shared team favourites. Quick-add selects current first variant; review this default with cashiers. |
| Customer locally stored favourites and recently viewed | C | Implemented in `menu.js`; capped local IDs, filters invalid catalogue IDs, controls added to menu. | Device-local, not account-synced; availability is sourced from current product props. |
| Customer reorder | A/C | Implemented from existing order history in `customer-app.js` and menu event in `menu.js`; current product ID and current variant label/price are matched from the live catalogue; unavailable or changed variants are skipped; historical unit prices are never carried. Current promotion is cleared and checkout remains normal. | Historical modifier/add-on decomposition is not verified by the existing order-item shape, so extras are not replayed; customer must reselect. Validate tests and owner UX. |
| POS counted opening float (13 denominations, UUID replay) | B/D | Codex contract verified in `docs/ARENA_BACKEND_CONTRACTS.md` at PR head `c4587c29`; no counted-float form is wired in this Arena branch. | Pair UI with migration `20261216000700` only. Current Arena app still calls legacy `baduma_pos_start_shift({p_cash})`; do not enable new RPC in production without verified migration and role-scoped acceptance. |
| Kitchen restricted queue | B | Codex PR contract/migration describes `baduma_kitchen_queue()` and `baduma_kitchen_transition({p_order,p_next})`. Not connected in Arena UI. | Pair migration `20261216000500`, verify deployed and `kitchen.use` grants; the queue is online delivery/dine-in only, max 100, accepted/preparing/ready, excludes financial/customer private fields. Department routing and POS ticket handling not supported. |
| Driver transfer payment | B | Latest Codex runtime contains transfer handover handling; current Arena `realtime.js` remains on older cash-only driver completion flow. | Pair `baduma_driver_complete` and transfer verification/handover contracts, shift/arrival gates and actual signature capture. Do not port old completion RPC or fabricate signature. |
| Rejection reason | B/D | Codex contract provides `baduma_reject_order` with required trimmed 1–500 character reason; Arena still uses generic `baduma_dispatch_order` in reject path. | Pair migration `20261216000400`; only eligible new delivery/dine-in, and only `orders.manage`/master admin. Do not wire before paired release. |
| Realtime subscription lifecycle | A/B | Arena app has existing subscriptions and refresh/cleanup. Codex handover says subscribe after session, refetch on reconnect, deduplicate by record ID. | Do not establish a second competing Realtime channel architecture; test when isolated beta is available. |
| Product availability and price management | A | Existing `ProductManager` supports availability, variants/prices and extras; image preview refinement already shipped in prior Arena work. | Backend authorization remains authoritative. No cashier/steward report access added. |
| Visual customer table selector | A | Prior Arena implementation reads enabled table labels; occupancy not represented. | No open-tab access in customer flow; table transfers/splits require contracts. |

## Prioritized assessment of the 30 requested ideas

| # | Feature | Class | Priority / next action |
|---:|---|---|---|
| 1 | Quick product favourites | C | Done: local POS/customer favourites. Shared/employee favourites are later (D/E). |
| 2 | Recently ordered products | C | Done: customer recently viewed, not mislabelled as “ordered”. Actual “recently ordered” requires server history. |
| 3 | Customer reorder | C | Done with current catalogue rematching, price refresh, skipped unavailable lines, no historic add-on/price reuse. |
| 4 | Product availability toggle | A | Existing Admin control. Improve authorization/feedback after isolated role tests. |
| 5 | Visual dining map | A/D | Customer enabled-table tiles exist; staff map can show labels only until authorized occupancy source exists. |
| 6 | Hold/resume order | D/E | Requires draft/tab contract, ownership, expiry, and payment rules. |
| 7 | Table transfer | D/E | Needs atomic tab/order relation and audit contract. |
| 8 | Merge open tickets | D/E | Financial/order-line merge semantics and audit required. |
| 9 | Split bills | D/E | Settlement allocation/rounding/refund and authorization contract required. |
| 10 | Multiple payment methods per bill | D/E | Payment ledger and reconciliation contract required. |
| 11 | Authorized discount requests | D/E | Approval/limits/audit contract. Existing promotions are not a substitute. |
| 12 | Authorized void requests | D/E | Refund/void authority, reason and audit contract. |
| 13 | Kitchen ticket notes | D/E | Current queue response has no notes. Owner and Codex decide schema/visibility. |
| 14 | Preparation timers | A/C | UI can calculate elapsed time from `created_at`; only if queue data is available. Not yet implemented in Arena. |
| 15 | Kitchen department routing | D/E | No departments/assignment contract. |
| 16 | Busy mode | D/E | Availability/order-throttling operation and customer messaging require backend semantics. |
| 17 | Preparation time estimates | E/D | Existing product prep minutes only; order-volume-adjusted estimates need owner-approved model. |
| 18 | Scheduled orders | D/E | Scheduling/cutoff/availability contract absent. |
| 19 | Customer collection | D/E | Codex explicitly says pickup channel/payment/cancellation is pending owner decision. Keep disabled. |
| 20 | Order-ready notifications | B/D | Existing app notifications exist; role/status trigger policy and customer channel to confirm. |
| 21 | Delivery status timeline | A | Existing customer timeline; verify status copy and live behavior in beta. |
| 22 | Driver transfer payment | B | Codex runtime + RPC contract exists on PR branch; requires paired merge/deployment and frontend reconciliation. |
| 23 | Secure cash handover | B | Existing functions and Codex API contract; role-scoped beta test before changing UI. |
| 24 | Receipt reprint | A/B | POS receipt presentation exists; Codex receipt RPC in PR must replace unsafe/direct read in coordinated integration. |
| 25 | QR receipt reference | D/F | Requires stable short reference and privacy/rate-limit contract. |
| 26 | QR table ordering | D/E | Needs table auth/assignment and duplicate prevention rules. |
| 27 | Loyalty/rewards | D/E | Existing tasks/loyalty shell does not imply reward ledger. Define points, expiry, redemption before implementation. |
| 28 | Product sales analytics | D | Existing reports aggregate sales; item-level analytics authorization/contract required. |
| 29 | External order channels | F/D/E | No integration asserted. Official platform API, merchant authorization, external IDs/idempotency and menu/status reconciliation required. |
| 30 | Operational activity history | B/D | Existing admin audit may exist; read schema/permission and event coverage before exposing. |

## Benchmark notes (workflow ideas, not BADUMA feature claims)

- **Uber Eats Orders:** its public merchant guide describes a visually distinct incoming order, explicit acceptance, in-progress and ready states, order history, product out-of-stock controls and busy/prep-time controls. These suggest high-value patterns—clear inbox attention, explicit confirmation, status filters, and actionable availability—without asserting a BADUMA connection. [Uber Eats Orders User Guide](https://help.uber.com/merchants-and-restaurants/article/uber-eats-orders-user-guide?nodeId=cf66954d-a1c7-4148-a011-3c2bee00a6ad).
- **Toast KDS:** official support material describes prep and expediter fulfillment as separate configured stages. This supports explicit kitchen state hierarchy, but BADUMA’s Codex contract currently supports only accepted→preparing→ready; do not invent a separate expo state. [Toast two-level fulfillment guide](https://central.toasttab.com/articles/Knowledge/Using-KDS-Two-Level-Fulfillment).
- **Square:** official Catalog docs describe categories, variations/modifiers and distinct kitchen-facing names. BADUMA already has customer product names, variants and extras; dedicated kitchen names would require owner/catalogue approval and a backend data contract. [Square Manage Menus](https://developer.squareup.com/docs/catalog-api/manage-menus).
- **PickMe Food:** official public customer FAQ covers order tracking, COD/card/points (where offered), promotions and optional self-pickup. These are customer-platform capabilities, not evidence of BADUMA’s merchant integration or approved pickup behavior. [PickMe FAQs](https://pickme.lk/faqs/).

No proprietary interface, logo or asset was copied. No private merchant system was accessed.
