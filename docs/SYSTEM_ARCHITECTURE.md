# BADUMA system architecture map

## Verified architecture

```text
Static browser pages (root index /customer/ /admin/)
  ├─ embedded/bundled React menu app in index.html (large inline bundle)
  ├─ menu.js + menu-photos.js + 39 food/asset-*.js + CSS
  ├─ customer-app.js / customer-directory.js / email-auth.js
  ├─ admin-modules.js / operations.js / alerts.js
  └─ realtime.js → Supabase JS UMD CDN → Auth + PostgREST/RPC + Realtime
                                                     ├─ PostgreSQL public schema (23 RLS-enabled tables)
                                                     ├─ `baduma_private` SQL business logic / public RPC wrappers
                                                     ├─ Supabase Auth (JWT, email OTP/password)
                                                     ├─ Supabase Storage (bucket list not obtained)
                                                     └─ Edge Functions: baduma-staff-admin, baduma-delivery-route
```

Static delivery/hosting is unresolved: README says serve repository as static files, while notes refer to a retained Sites deployment and `dist`. Cloudflare account/Worker unverified. No local server/API gateway, package/build manifest, CI, backend service code for Postgres, or local Edge deployment config is present.

## Entrypoints and responsibility boundaries
- `index.html`: public ordering application and large inlined compiled React/menu code; embeds shared React dependencies and product photography, then loads modular scripts.
- `customer/index.html`, `admin/index.html`: separate role-facing entrypoints. Both load common assets and Supabase library; inspect their relative/root asset paths when hosting subpaths.
- `customer-app.js`, `email-auth.js`, `customer-directory.js`: customer UI/auth/profile/directory operations.
- `admin-modules.js`: admin navigation and product/expense/staff modules.
- `operations.js`: order/POS/driver operations.
- `alerts.js`: notifications/sound.
- `realtime.js`: Supabase client integration, shared state, RPC/data operations, subscriptions and role gating.
- `backend/*.sql`: deployment SQL definitions for realtime/business functions and permissions; local files do not represent all 15 applied migrations.
- `backend/staff-admin.ts`: Edge Function source for privileged Auth Admin user operations.

## Data/API shape
Browser JS calls Supabase PostgREST tables and named SQL RPCs directly. `baduma_private` contains protected internal functions; public wrappers are granted to roles and expected to enforce permissions. Deployed route function confirms Auth JWT validation, coordinate validation, settings read and OSRM route calculation. Staff admin source uses service-side API operations (source inspection); deployed bundle not decoded independently. Tables include order, menu, staff, POS, settlements, expenses, payroll, customer profiles/messages, notifications, settings and rider GPS. 23 public tables have RLS enabled. 13 tables are in `supabase_realtime` publication.

## Database relationship evidence
Remote constraints verified include: order_items→orders cascade and product→products set null; orders→customer Auth user, dining table and POS shift; cash_settlements→orders and optional POS shift/receiver; POS tabs→dining tables; employees→Auth users; employee_records→employees cascade; notifications→Auth user/orders/messages. Tables include typed FKs/checks/unique constraints; full schema definition export was truncated by connector. No customer-address separate table exists in queried public schema; address is a field on customer_profiles. No separate kitchen department/queue or delivery-record table was found; delivery facts live in orders, driver shifts, rider_locations and cash settlements.

## State management and design assessment
State is browser-level React hooks/context plus module-global Supabase client/state; backend is authoritative for critical price/order/permissions where SQL RPC exists. This is workable for a relatively small static front end but highly coupled: multiple routes share an extensive script bundle, business operations/UI modules are plain scripts, and generated artifact conventions conflict with checkout. Keep architecture; targeted extraction, shared typed contracts and a reproducible static asset pipeline are recommended after review, not a framework rewrite.

## Boundaries and limits
RLS is enabled on all 23 enumerated public tables. A live policy issue is documented in `SECURITY_AUDIT.md`: `cash_settlements.authorized_settlement_read` appears to authorize any authenticated user for any settlement whose order exists. Public settings/catalog are readable. No privileged keys exposed in app were found in this inspection; secret metadata names exist but values were not inspected. Cloudflare, Storage bucket settings, backup/restore, DNS and production host behavior remain unknown.
