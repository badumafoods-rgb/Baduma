# Backend audit — Phase 02

## Architecture and actual inventory
Supabase PostgREST + PostgreSQL is the application backend. Frontend `realtime.js` initializes the Supabase client; browser clients call REST tables and RPCs. Privileged user lifecycle is in Edge Function `baduma-staff-admin`; delivery routing is `baduma-delivery-route`. PostgreSQL private schema contains internal implementation functions. No local API server, queue worker, cron/scheduled function or other external integration was found in tracked files. The static frontend points at a pinned Supabase JS 2.95.3 CDN package. No privileged service key appears in the frontend source scan; Edge service credentials are Supabase-managed and their values were not read.

Supabase metadata: 23 public base tables, RLS enabled on all 23, 39 RLS policies, 32 public SQL routines, 2 active JWT-protected Edge Functions. Public schema list: admin_audit, app_notifications, baduma_driver_shifts, baduma_pos_shifts, baduma_pos_tabs, cash_settlements, categories, customer_memberships, customer_messages, customer_profiles, dining_tables, employee_records, employees, expenses, order_items, orders, payroll_entries, payroll_payments, product_variants, products, promotions, restaurant_settings, rider_locations. No separate customer_addresses, kitchen departments/queue, inventory or delivery_records table was observed. Customer address is held in customer_profiles; delivery data appears on orders/settlements/driver shifts.

## SQL RPC inventory (signature → result; implementation status)
All listed as IMPLEMENTED BUT UNTESTED unless noted. Signatures/results are from live `pg_proc`; sensitive live calls were not made. The role/authorization expectation below is inferred from wrapper/body/policy evidence and must be confirmed by direct role tests.

| Routine | Inputs → output | Apparent purpose / role | Verification |
|---|---|---|---|
| baduma_active_riders | none → table(user_id,name) | active assigned drivers; orders.manage | untested |
| baduma_admin | none → boolean | JWT admin helper; RLS | body inspected; untested |
| baduma_begin_order | order uuid,rider uuid → void | initialize dispatch / rider assignment; staff | body not retrieved |
| baduma_confirm_delivery_distance | order uuid, km numeric → void | manager confirms final route bill | body wrapper inspected; untested |
| baduma_customer_directory | segment,search,offset,limit → jsonb | admin customer lookup | body not retrieved |
| baduma_deliver | id,cash,signature → void | legacy delivery completion wrapper | body not retrieved; potential legacy path requires parity review |
| baduma_dispatch_order | id,next,rider → void | checked order transitions; orders.manage | local body inspected; untested; rejection reason requirement unclear |
| baduma_driver_complete | order,amount,signature,method,reference → void | driver delivery/COD/transfer completion | body inspected; untested |
| baduma_driver_confirm_transfer | order → void | confirm transfer/handover lifecycle | body not retrieved |
| baduma_driver_progress | order,step → void | driver progress/arrival | body not retrieved |
| baduma_driver_shift | open bool,km numeric → void | driver shift open/close | body not retrieved |
| baduma_handover | id,cash → void | cashier receives driver cash | wrapper only; untested |
| baduma_has_permission | key text → boolean | permission check for RLS/RPC | body/name observed; untested |
| baduma_me | none → jsonb | caller role/profile | body/name observed; untested |
| baduma_operations_report | from,to,mode,offset → jsonb | admin operations reports | body not retrieved |
| baduma_pay_salary | payroll uuid,date,amount,request uuid → uuid | payroll payment, idempotency key | body not retrieved |
| baduma_place_order | details jsonb,items jsonb,request uuid,cash int,code text → uuid | customer order creation; rejects POS mode | wrapper inspected; untested |
| baduma_pos_add_table | label text → uuid | manager/admin table setup | body not retrieved |
| baduma_pos_admin_report | date → jsonb | POS sales/shift report; admin-only | body inspected; untested |
| baduma_pos_close | table,revision,items,promo,request,method,cash,due,reference → uuid | POS checkout; pos.use | body inspected; untested |
| baduma_pos_end_shift | shift uuid,counts jsonb → void | close till/reconcile denominations; pos.use | body inspected; allows zero float at start; untested |
| baduma_pos_receipt | bill uuid → jsonb | receipt data; likely POS role | body not retrieved |
| baduma_pos_receive_delivery | order uuid,cash int → void | receive delivery cash at POS | body not retrieved |
| baduma_pos_save_tab | table,revision,items,promo → uuid | save open tab with concurrency token | body not retrieved; untested |
| baduma_pos_start_shift | cash int → void | open POS till; pos.use | body inspected; accepts zero |
| baduma_pos_workspace | none → jsonb | POS bootstrap/catalogue/shift | body not retrieved |
| baduma_record_change | trigger → trigger | audit logging | body/trigger attachments not fully inspected |
| baduma_register_customer | app_source text → void | customer membership registration | body not retrieved |
| baduma_save_payroll | employee,period,basic,allowance,deduction,notes → uuid | payroll record | body not retrieved |
| baduma_save_product | id,name,category,prep,available,variants → void | product CRUD; products.manage | local permission/validation source inspected |
| baduma_save_product_details | same + ingredients,spice,image → void | extended product CRUD | signature/policy inspected; untested |
| baduma_staff_role | none → text | role lookup from JWT/db | helper; untested |

This table explicitly flags gaps: the connector did not return every function body or ACL, so dependency/input constraints/role details for those routines remain unverified. All function records have status IMPLEMENTED BUT UNTESTED; do not use inferred purpose as evidence of safe behavior. Public and private overloads may exist.

## RLS, constraints and data integrity
RLS enabled on 23 tables; FORCE RLS false. Policy output returned 39 records. Direct policy text reveals high-severity broad `cash_settlements` read grant (see `SECURITY_AUDIT.md` and `ROLE_PERMISSION_MATRIX.md`). Other observed policies scope profile/message/notification/driver records and permission-gate expenses/products/payroll. RLS presence is not a full security test.

Catalog query returned 122 constraints (truncated in connector response) and 38 indexes. Verified examples: unique `orders.request_id`, partial unique one-open POS and driver shift indexes, POS tabs tied to dining tables and revision, order items cascade by order and set product null on delete, product variants composite key, settlement keyed to order, counts/value check constraints. `orders.status` allowed values include new/accepted/rejected/preparing/ready/out_for_delivery/delivered_pending_handover/closed/cancelled. The intended path lists Pickup, which is not a database status; pickup may be represented by `out_for_delivery`/driver progress details and needs product owner confirmation. `orders.channel` allows delivery/dine_in/pos; no separate pickup channel evidenced.

## Local functions and external integrations
- `backend/staff-admin.ts`: 67-line Edge Function source; accepts create/update/reset_password; validates caller using `baduma_me`, manager/admin hierarchy and allowed permissions; service key remains server-side; creates Auth user and employee row with compensating delete on insert failure. No live test. Deployed bundle parity unknown.
- `baduma-delivery-route`: active v2, JWT true. Deployed bundle source (extracted in connector result) validates bearer user, POST/OPTIONS, coordinates, `BADUMA_OSRM_URL`; reads settings; calls OSRM with 7s timeout; max route 100 km; server computes fee. No call made, no response/error path verified. CORS wildcard and rate limiting should be reviewed.
- Other local SQL is in `backend/realtime.sql` and `backend/admin-permissions.sql`; this is not an authoritative full migration folder.

## Build/runtime verification
`node backend/verify-client.cjs` PASS; root and `food/*.js` syntax PASS. Admin UI test fails because `dist/admin-modules.js` is absent. No build/test/lint/TS compiler. See `TESTING_ARCHITECTURE.md`.
