# Command 04 integration status — 2026-12-16

This release branch combines Arena `d1a9236` with Codex `c4587c2`-based changes and the integration work. It does **not** claim an unrestricted production release.

## Implemented in this checkout

- Admin test runner now mocks same-origin synthetic test config, awaits async app bootstrap, asserts an actual app render, keeps async confirmation behavior and retains an HTTPS product-photo preview assertion.
- Staff POS uses documented `baduma_pos_workspace`, `baduma_pos_close`, `baduma_pos_receipt`, counted-opening and nine-argument payment contracts; retries preserve request UUID and full immutable payload through ambiguous failures.
- Counted opening activates only in beta when the beta config explicitly advertises the migration feature; otherwise the existing amount-only start-shift RPC remains available.
- Arena product picker, responsive POS layout, variants, quantity controls, cash keypad, promotion selection, POS favourites and quick picks are retained. POS add-on selection is deliberately disabled with an explanatory UI until server migration review (see `POS_ADDON_RELEASE_GATE.md`).
- Limited kitchen queue and accepted→preparing→ready transitions use the documented restricted RPCs. Existing driver pickup/arrival, genuine signature, exact COD and settlement paths and customer favourites/reorder remain in source.
- The beta deployment runbook uses only project reference `hwjkoxyeyehzqgskfqxe` and the existing Pages project `baduma-beta`; it does not push migrations, deploy assets, touch DNS, or alter production.

## Release blockers / owner/operator gates

1. This repository does not contain the installed definitions for `baduma_pos_close`, `baduma_pos_receipt`, or a standalone empty-database schema baseline. A product-specific add-on migration cannot safely replace or amend those routines from this source alone. POS extras are disabled; customer-facing existing extras code remains as-is and must be verified against the actual customer RPC before hosted activation.
2. The current POS component supports walk-in checkout only. Table/tab state/revision selection is not wired because the exact `baduma_pos_workspace` table shape and `baduma_pos_save_tab` response shape are not in the contract. No table payload is guessed.
3. The included driver surface currently completes cash deliveries; transfer-reference capture is still pending despite the backend transfer verification contract.
4. No isolated beta secrets, test accounts, migration state or hosted authorization were available in the checkout. Do not deploy until the operator verifies project identity, applies/reviews migrations, configures Auth redirects/test SMTP/Edge origin and supplies protected build-time beta config.
5. Existing regression checks are source/synthetic tests. Hosted PostgREST, Chromium with real beta auth, Realtime, transfer, and empty-schema baseline acceptance were not run here.

## Validation run

The final source-level suite passed: `node --check realtime.js`; `node backend/check-admin-ui.cjs`; `node backend/check-frontend-ui.cjs`; `node backend/check-customer-ui.cjs`; `node backend/check-alerts.cjs`; `node backend/check-design-system.cjs`; `node backend/check-static-assets.cjs`; `node backend/tests/check-beta-target.cjs`; and `node backend/tests/check-settlement-rls.cjs` (18 PostgreSQL/PGlite policy checks including reapply). UI tests use synthetic fixtures/mocks. The full `backend/sandbox/run.cjs` needs external PostgreSQL and PostgREST binaries not installed in this environment and was not run.

## Follow-up regression repair

On 2026-12-16, the counted-opening frontend was exercised in a beta-config synthetic harness. That test caught two integration defects: the digit-validation regex was over-escaped and denomination inputs were sent to PostgreSQL as strings although migration `20261216000700` requires JSON numbers. Both were fixed. `backend/check-frontend-ui.cjs` now tests 13 denomination inputs, valid opening enablement, integer numeric payload shape, the shift-aware close payload, and receipt RPC using synthetic mocks. The full source-level regression set was rerun; see the session report for exact results. No hosted database calls were made.
