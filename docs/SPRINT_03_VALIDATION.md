# Sprint 03 Validation

Updated: 2026-12-16. Scope currently limited to safe customer frontend fixes and mocked UI coverage; admin/POS/backend behavior has not been modified. No production service or records were accessed.

## Changes and regression evidence
- `menu.js`: cart contents are stored in versioned local storage using product ID, variant, extras and quantity only; prices are re-derived from the current catalogue and stale/unavailable/invalid rows are discarded. Hydration waits for catalogue availability, avoiding accidental erasure on asynchronous catalogue load.
- `menu.js`: prevent duplicate rapid customer order submits with a synchronous ref lock; provide a fallback message for non-Error failures and release lock in `finally`.
- `menu.js`, `menu.css`: support HTTPS catalogue photo URLs and an accessible fallback on broken photos.
- `backend/check-customer-ui.cjs`: synthetic-only VM regression coverage for cart persistence, reprice-on-restore, duplicate-submit suppression, cart reset and image error fallback, in addition to existing customer UI coverage. No backend calls are invoked.

## Commands
`node backend/check-customer-ui.cjs` — PASS (customer UI and synthetic mocks; no backend calls).

Remaining required checks and whole-repository syntax checks have not yet run. Browser/device/console validation has not been run. Browser tooling was unavailable in Sprint 02; do not claim Sprint 03 browser testing without re-probing. No deployment or merge.
