# BADUMA POS UI Upgrade

Stage 02 implementation in this branch is a UI-only reorganization of the existing `Sale` component in `realtime.js` and `admin.css`.

## Layout and workflow
- Tablet/desktop: searchable, category-filtered product card catalog beside a sticky current-ticket/payment panel; responsive collapse to one column at narrow widths.
- Product cards use existing `BadumaMenuPhotos`/approved HTTPS `image_path`, lazy image decoding, accessible image error fallback, category, name, and each available size/price quick-add.
- Unavailable catalogue products remain visible but quick-add is disabled. No price or availability is fabricated.
- Ticket lines have labeled +/- controls, bounded quantity, remove action and catalogue add-ons/variation data preserved in the existing line-name format.
- Existing promo, subtotal, discount, total, cash, change and Record Sale handler retained. Cash denomination and exact-total controls plus tactile keypad remain.
- Receipt preview/print stays on the existing receipt data contract. Existing shift/financial behavior is not simulated or modified.

## Visual table selection
Customer dine-in checkout now requests active `dining_tables` rows only when the guest selects Dine in. A small CSS/SVG tile selector displays actual labels and an `Enabled` state sourced from the existing `active` field. The UI explicitly says occupancy is not represented. It does not infer availability, occupied/open tab, or order status. If the read fails, current host-provided table-number entry remains as a fallback; if a successful read returns no active tables, checkout cannot claim an available table.

## Integration preservation
- POS continues to call `place({mode:'pos'}, cart, cash, code)`. No new RPC, backend request contract, cash calculation, shift bypass, or fake success response.
- Dine-in sends the existing `details.table` label expected by current order flow; the new list read is `SELECT id,label,active`, no schema change.
- Add-ons/variants are drawn from current catalogue props. Server remains final validation for the existing order route.

## Regression and limitations
`backend/check-frontend-ui.cjs` uses synthetic product/category/order data. It verifies the product card/image map, category/search, quick add, quantity controls, existing add-on serialization and pricing presentation, exact cash total, denomination/keypad structure, and duplicate submission suppression without any backend calls. `backend/check-customer-ui.cjs` exercises the customer table tile state using a synthetic active-table row. Tablet, print, browser keyboard, real catalogue mapping, shift workflow, and backend integration require later isolated acceptance.
