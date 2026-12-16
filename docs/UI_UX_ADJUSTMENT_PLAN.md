# UI/UX adjustment plan

## Independent frontend optimization (2026-12-16)
Preserve original BADUMA logo/artwork and premium dark-green/olive direction. Customer image fallback/cart improvements remain. Admin navigation collapses to an accessible scrollable mobile menu. POS cash entry includes denomination shortcuts, exact total and numeric keypad; quantity is clamped, duplicate submit guarded, and responsive rules support narrow/tablet layouts. Deactivation confirms. Settlement availability is communicated without implying a zero balance. Source review raised sub-8px premium captions to 8px and brought affected action controls to a 44px touch target. No browser visual, touch, viewport, keyboard, print, or screen-reader acceptance is claimed. Some typography, spacing, global consistency and performance tasks remain in `SPRINT_03_TASK_STATUS.md`.

**Brand constraint:** retain current BADUMA olive/dark-green direction, existing artwork and premium food imagery. No redesign performed. Screenshots were not captured; no browser runtime/screenshots were available in this phase.

| Screen | Source / evidence | Audit observation | Proposed adjustment (not implemented) | Priority |
|---|---|---|---|---|
| Customer homepage/menu | `index.html`, `menu.js`, `premium.css`, `menu.css` | 399 KB root HTML includes huge compiled bundle; 39 JS food assets loaded sequentially | defer/lazy-load lower menu imagery and split asset fetch batches; verify first content/CLS on mobile | P2 |
| Product detail/cart | `menu.js`, `customer-app.js`, `customer-app.css` | source-based product options/cart exist; no browser test | exercise labels, error/empty/loading, quantity controls and sticky checkout on narrow widths | P1 |
| Customer auth modal | `email-auth.js` | email OTP and password/forgot path in source; OTP text says six digits whereas live Auth reports OTP length 8—**visible mismatch** | unify code length, show resend/error/expired states; successful test-inbox flow | P0 |
| Admin navigation | `admin/index.html`, `admin-modules.js`, `admin.css` | admin test harness missing `dist` artifacts; screen render not run | fix harness/source paths; audit menu destinations and permission visibility against RLS | P1 |
| Orders/operations | `operations.js`, `realtime.js` | source includes operations; transition states not browser verified | show allowed transitions and rejection reason, recoverable reconnect/loading state | P1 |
| POS | `operations.js` | backend models shifts/counting; visual workflow not verified | explicit opening float review, denomination reconciliation, safe confirmation dialogs and cashier-only information | P1 |
| Kitchen | no dedicated kitchen module detected by filename/schema | no dedicated queue/department table established | define authorized kitchen-only surface and test tablet/touch interactions before UI work | P1 |
| Driver | `operations.js` | location flows require browser permission; not exercised | clear consent, active-sharing indicator, stop control and foreground-only limitation; no background promise | P1 |
| Settings/notification | `alerts.js`, `admin-modules.js` | latest commit moves notification/sound controls into Settings | verify accessible toggles, persistence and browser sound unlock; add visible permission guidance | P2 |

## Sprint 02 findings and unresolved UI work
- Existing mobile layouts define responsive breakpoints (customer max-width 650px, menu multiple narrow breakpoints, admin max-width 800px); CSS review is not equivalent to rendered viewport verification.
- POS `Record sale` cannot complete with current integration because it invokes order RPC in POS mode; do not polish this screen around a broken API. Coordinate shift opening/checkout UI against Codex RPC contract.
- Reject button has no reason entry; collect only after backend contract supports persistence.
- Customer checkout has delivery and dine-in/table but no pickup option.
- Existing `menu.js` components have functional text search, category select, variant and extra controls, cart quantity/removal, and no-match/empty messaging, now source-tested with fixtures. No visual screenshots available.

## Responsive/accessibility verification required
Run screenshot/device checks at 360×800, 390×844, 768×1024 and desktop once local static hosting works. Inspect horizontal overflow, minimum 44px touch targets, keyboard focus, semantic headings/labels, contrast, reduced motion, error announcements, dialog focus/escape behavior and table overflow. None of those are claimed verified.
