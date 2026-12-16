# BADUMA Frontend Optimization Report

Date: 2026-12-16. Branch: `arena/9bc4be5f-baduma`. Scope: safe frontend-only work; no production resources, live backend calls, Auth settings, permissions, financial contracts, or Realtime architecture changed.

## Improvements implemented

- **Typography:** increased premium theme caption text declared at 5–7px to an 8px floor for legibility. Other varied heading/body sizes remain intentionally responsive and hierarchic rather than flattened into one size.
- **Touch targets:** affected customer menu buttons, premium toolbar/page actions, organic menu actions, customer quick-actions, customer-app page action, and POS keypad controls now use at least 44px minimum heights (keypad 52–56px). Added source-level regression assertions.
- **Admin layout:** added accessible collapsed mobile navigation with expanded state, control relationship, close-on-navigation, and a scrollable compact menu. Added confirmation before product and promotion deactivation.
- **Customer UI:** preserved prior cart persistence/repricing, image fallback, and checkout duplicate protection; applied phone input pattern/input mode and touch-target corrections. No pricing/order behavior changed.
- **POS UI:** denomination shortcuts, exact-total cash entry, numeric keypad, bounded integer quantity, duplicate-submit guard, responsive keypad/cash layout. Existing `place({mode:'pos'})` call path and RPC/financial behavior were not altered.
- **Order/notification robustness:** explicit empty/unavailable settlement relation states; no missing/empty state is interpreted as zero. Notification read-update rejections are surfaced as status messages.
- **Browser handover:** optional offline smoke script added; it was not executed because browser tooling is absent.

## Confirmed defects and source evidence

- Premium stylesheet contained extremely small 5–7px caption rules; raised to 8px and added regression assertion.
- Several customer quick action/page controls and premium menu action overrides fell below 44px; normalized those affected targets and asserted source declarations.
- Admin had no collapsible navigation control for small viewports; added accessible control and structural test.
- Product and promotion deactivation did not ask for confirmation; added confirmation. Mock test ensures cancellation does not update product availability.
- POS quantity accepted arbitrary numeric values and Record Sale had no synchronous duplicate click lock; clamp and lock are covered with synthetic VM tests.
- Settlement relation can be absent/null/empty; UI now explicitly represents unavailable/empty without a false balance. Tested helper states with synthetic fixtures.
- Notification update promise rejection had no local catch; now caught with feedback and tested with a synthetic rejected update.

No accidental CSS conflict was confirmed. Repeated selectors found in the source audit are in responsive or theme-layer rules; they were retained because deleting them could change intended presentation. Existing shared brand colors, original logo/artwork, prices, and business rules were preserved.

## Performance review (unmeasured)

Source inspection found menu images use lazy loading and async decoding except the detail hero, and a sample of 39 embedded data URIs contained no byte-identical duplicates. Several food image script assets are large (largest approximately 632 KB). Converting/ recompressing assets was not attempted because that risks altering approved food photography and requires image/runtime evaluation. No load-time, memory, Lighthouse, or network performance measurement was performed; no improvement is claimed.

## Test results

Syntax checks passed for root `*.js`, `food/*.js`, and `backend/*.cjs`. The existing scripts passed: `backend/verify-client.cjs`, `backend/check-admin-ui.cjs`, `backend/check-auth-otp.cjs`, `backend/check-static-assets.cjs`, `backend/check-customer-ui.cjs`. New targeted tests passed: `backend/check-frontend-ui.cjs`, `backend/check-alerts.cjs`. `git diff --check` passed. All mock data was synthetic; no backend RPC/write was called by the new tests.

## Limits and follow-up

Browser/device/keyboard/screen-reader/contrast/print acceptance remains unverified. The optional `backend/browser-smoke.cjs` requires a separately installed Playwright/Chromium and isolated test URL; it is not an instruction to install or target production. Runtime performance profiling and remaining cross-module typography/spacing visual audits require browser support. See `SPRINT_03_TASK_STATUS.md` for outstanding items and Codex dependencies. OTP six/eight-digit frontend compatibility and the completed settlement-null behavior are preserved.
