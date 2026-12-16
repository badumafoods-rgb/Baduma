# Sprint 02 validation and beta preparation

Updated 2026-12-16. No production requests, customer data, financial data, Auth changes, GPS activation, notifications or deployments were used.

## Browser availability
No Playwright, `@playwright/test`, Puppeteer, jsdom or browser binary (Chromium/Chrome) is installed in the agent environment. No browser automation or screenshots could be captured. We did not install a browser framework because browser binary download/runtime is unavailable and this repository has no package manifest/lockfile. No test connected to the live Supabase project.

A reproducible mocked UI-tree regression test is supplied: `node backend/check-customer-ui.cjs`. It loads `menu.js` in a VM with a minimal React-like hook/element mock and synthetic products; it tests search/category composition, product detail, variants, add-ons, cart add/update/remove/empty state and offer totals. The test never calls backend APIs. It does not simulate CSS layout, real DOM, network or viewport rendering.

For browser acceptance once an approved runner exists: serve repository root as static content, run isolated/mock-backend test app with no Supabase credentials, then capture 360, 390, 768, 1024 and 1440 px screenshots. Browser checks must assert no horizontal overflow, navigable menu/cart/profile, clear errors and minimum touch target sizes. Actual viewport results are currently unavailable.

## Actual checks run
- `node --check` on all root JS, `food/*.js`, and `backend/*.cjs` — PASS.
- `node backend/verify-client.cjs` — PASS (existing static client assertions only).
- `node backend/check-admin-ui.cjs` — PASS.
- `node backend/check-auth-otp.cjs` — PASS (source contract only, not Auth integration).
- `node backend/check-static-assets.cjs` — PASS (root-relative entrypoint resources exist).
- `node backend/check-customer-ui.cjs` — PASS (synthetic product fixtures, no backend).
- `git diff --check` — PASS.

No build, real browser, screenshot, cross-viewport, OTP delivery, POS transaction, Kitchen or Driver backend execution was performed.

## Confirmed integration defects/requirements found during source trace
- POS view renders `Sale` in `realtime.js`, which calls shared `place({mode:'pos'},...)`; `place` sends `baduma_place_order`, whose live wrapper rejects mode `pos` and instructs use POS register. The visible POS record-sale action therefore cannot succeed through its current RPC. Required fix depends on Codex's authorized shift-aware `baduma_pos_close` contract; Arena did not modify financial/backend flow.
- Order reject button calls `baduma_dispatch_order` with `rejected` directly and no reason; live RPC signature accepts only order, next status and rider, with no reason argument. Mandatory rejection reason requires Codex RPC/schema and client contract changes.
- Customer checkout exposes delivery and dine-in/table, not pickup; live channel constraint lists delivery/dine_in/pos. Add only after owner/Codex defines backend representation.
- No dedicated Kitchen navigation/role queue or department backend contract is exposed in current frontend. Codex/owner dependency.
- `realtime.js` hardcodes the live Supabase project URL and public publishable key. Without an approved isolated demo backend/configuration, beta screens would still target production. Beta demo is blocked until data isolation exists (BAD-BETA-001).

Bug IDs and ownership are in `MASTER_BUG_REGISTER.md`. Existing forms and features not executed in a browser remain untested, not verified.
