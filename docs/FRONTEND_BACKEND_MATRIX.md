# Frontend/backend integration matrix — Phase 02

## Sprint 03 frontend notes (continued, 2026-12-16)
Customer cart persistence is frontend-only and reprices from the current catalogue; duplicate-submit guards are UI protection, not backend idempotency. Product photo display accepts HTTPS `image_path`; no storage contract added. POS changes are presentation/input validation only; Record Sale continues through the existing route and was not changed. Order screens tolerate missing, null, empty or populated `cash_settlements` relation data; unavailable does not mean zero, and no settlement balance is inferred/displayed. No backend contract or financial access policy changed. Mock regressions `backend/check-customer-ui.cjs` and `backend/check-frontend-ui.cjs` use synthetic data and no backend calls. OTP remains six/eight compatible until Codex verifies hosted contract. Browser testing not run.

“Source-linked” means a code path is visible; “not verified” means no current live request/test was executed. Endpoint names are exact where known from source or catalog.

| Feature / UI action | Frontend handler/source | Backend endpoint / RPC | Tables | Auth/permission | Expected / actual status |
|---|---|---|---|---|---|
| Catalogue browse | menu.js/customer-app.js/realtime.js | PostgREST SELECT | categories/products/product_variants | anon read | Source wired; no live render query test |
| Customer auth/signup OTP | `email-auth.js` `send()` | Supabase Auth `signInWithOtp`, `verifyOtp` | Auth; customer_profiles | email user | Implemented; hosted redirect/email config blocks confirmation |
| Checkout order | customer-app.js/realtime.js | `baduma_place_order` | orders/order_items/products/promotions/settings | customer; server-side pricing path | Static verify script passes only; live untested |
| Customer order history/status | customer-app.js/realtime.js | PostgREST + Realtime | orders/order_items | customer ownership RLS | Source wired; RLS policy exists; runtime isolation untested |
| Profile update | email-auth/customer app | PostgREST upsert/update | customer_profiles | owner RLS | Source evidence, no test |
| Staff create/update/disable | admin-modules.js | Edge `baduma-staff-admin` | Auth users/employees/employee_records | admin/manager hierarchy | Active JWT function; source exists; live untested |
| Product management | admin-modules.js | PostgREST + `baduma_save_product_details` | products/product_variants | products.manage | Source wired; RLS visible; live untested |
| Expense CRUD/report | admin-modules.js | PostgREST + `baduma_operations_report` | expenses/payroll etc. | expense permissions/admin | RLS rules visible; not function-tested |
| Online order action | operations.js/realtime.js | `baduma_dispatch_order` | orders/app_notifications | orders.manage | SQL transition wrapper exists; no outcome test |
| Reject order | `realtime.js` order action calls `dispatch(o,'rejected')` | `baduma_dispatch_order(p_id,p_next,p_rider)` has no reason argument | orders | orders.manage | Confirmed missing reason UI/API persistence; Codex contract required before Arena UI addition |
| POS shift/workspace | operations.js/realtime.js | POS UI uses shared `place()` → `baduma_place_order` for `{mode:'pos'}`; that public RPC explicitly rejects mode pos. Correct shift-aware RPC is `baduma_pos_close`, but current POS UI does not call it. | pos shifts/tabs/orders | pos.use | **Confirmed integration defect**; Codex must confirm shift-aware RPC args, then Arena can adapt UI. No live sale test. |
| POS save tab/checkout | operations.js | `baduma_pos_save_tab`, `baduma_pos_close` | pos tabs/orders/items/settlements | pos.use | revision/idempotency in SQL source; no concurrency test |
| POS close/report/receipt | operations.js | `baduma_pos_end_shift`, `baduma_pos_admin_report`, `baduma_pos_receipt` | shifts/orders/items | pos.use/admin | Source inspect only |
| Driver shift/route | operations.js | `baduma_driver_shift`; `baduma-delivery-route` | driver shifts/settings | rider/JWT | Edge source decoded from bundle; no route request made |
| Rider progress/GPS | operations.js/realtime.js | driver progress RPC + PostgREST | orders/rider_locations | rider with open shift; order/customer scoped reads | Published/policies present; no location test (intentionally) |
| Delivery completion/handover | operations.js | `baduma_driver_complete`, `baduma_pos_receive_delivery`, `baduma_handover` | orders/settlements/shifts | rider/cashier permissions | SQL functions exist; no execution |
| Notification badge/sound | alerts.js/operations | PostgREST/Realtime | app_notifications/orders | owner and staff roles | source present; not browser/device tested |
| Kitchen queue | none clearly isolated | generic order RPC/subscriptions | orders/order_items | kitchen role not proven | Incomplete/unclear; needs functional specification |

## Cross-cutting integration risks
- Root HTML and three route HTML files duplicate script declarations; version query `v=21` hard-coded. Root and source paths are present, but documented `dist` artifact missing.
- Three entrypoints load `/admin-modules.js`, `/realtime.js` and other root-absolute assets. This requires site-root hosting; subpath hosting can break without rewrites.
- Realtime publication includes 13 tables; Supabase health details report DB/replication disconnected.
- Email UI copy asks for a six-digit OTP while Auth config metadata reports length 8.
- No direct verified outcome exists for any fresh authenticated feature request in this phase.
