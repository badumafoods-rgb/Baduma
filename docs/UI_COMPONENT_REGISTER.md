# BADUMA UI Component Register

Current integration map after visual stages; browser/backend integration readiness is not a claim of runtime verification.

| Component / module | Existing frontend connection | Current UI role | Integration constraints / readiness |
|---|---|---|---|
| Customer `Menu` (`menu.js`) | `customer-app.js` `place()` -> existing `baduma_place_order`; product/catalogue from `products`, variants, categories, promos and restaurant settings | Browse/search/filter, details, add-ons, cart, delivery/dine-in checkout, image presentation | Existing order request contract unchanged; local cart uses catalogue reprice; dine-in table list is read-only active `dining_tables` data. |
| Customer auth/profile/orders/messages (`customer-app.js`) | Existing Supabase Auth, profile tables, orders/messages/driver locations, storage | Welcome, sign-in, order tracking, profile and help flows | Six/eight-digit OTP UI compatibility stays unchanged; do not change hosted Auth contract here. |
| POS `Sale` (`realtime.js`) | `place({mode:'pos'}, cart, cash, code)`; existing catalog/category/image props; receipt read after successful existing place result | Product grid, ticket, quantities/extras, promotion, cash keypad, receipt | POS Record Sale/RPC/financial contract and shift authorization unchanged. Shift-opening/closing interface is not part of current Sale module; do not fabricate it. |
| Customer dining table selector | Existing `dining_tables(id,label,active)` read; existing order `details.table`/current dine-in contract | Visual selection of enabled labels | No occupancy or open-tab source in current customer props; status is deliberately not inferred. Future occupied/available states require verified integration. |
| Master Admin/dashboard modules | `admin-modules.js`, `operations.js`, `customer-directory.js`, `realtime.js` views and existing RPC/table calls | Role-based dashboard, employees, products, expenses, reports, notifications and orders | Permissions and financial visibility remain server/source existing; UI changes do not grant access. |
| Orders / preparation controls | Existing `baduma_begin_order`, `baduma_dispatch_order`, distance/delivery/handover calls in `realtime.js` | Existing confirm, prepare, ready, dispatch and cash-handover controls | These existing transitions are not replaced. No dedicated Kitchen role/queue/view is configured in checked-in frontend; future kitchen screen awaits owner/Codex contract. |
| Driver/Rider view | Existing rider order assignment, GPS writes, delivery/signature and map links | Assigned delivery status, route/map link, signature and existing COD information | GPS, route, delivery/payment backend behavior unchanged. Unsupported driver features remain absent. |
| Notifications | `alerts.js` `app_notifications`, channel + poll, browser notification preference | Alert list, sound tests, device notification settings | Existing read/update access retained; rejected update now handled in UI. |
| Shared styling | `design-tokens.css`, `admin.css`, `customer-app.css`, `menu.css`, `premium.css`, `alerts.css` | Brand tokens, cards, forms, navigation, responsive states and focus ring | Additive CSS; CSS framework or bundler not introduced. |

## Not implemented as an active feature
No standalone Kitchen Display route/role, staff shift/reconciliation screen, real-time table occupancy/open-tab status, or unsupported operational status was added. Backend Codex/CEYTEQ confirmation and isolated data contracts are required first.
