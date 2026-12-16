# Testing architecture and reproducibility

## Current state/evidence
No `package.json`, lockfile, build configuration, test runner, CI workflow or project-owned bundler is tracked. Static files are served directly per README. `index.html` includes large compiled React code inline and refers to separately maintained modules. Source references `dist/` in docs/check script but no `dist` files exist in checkout.

Commands executed:
- `node --check` all root and food JavaScript: PASS.
- `node backend/verify-client.cjs`: PASS (static assertions: cart mapping, validation, totals, awaited checkout and authorization assumptions).
- `node backend/check-admin-ui.cjs`: FAIL, `ENOENT dist/admin-modules.js` (and test expects dist realtime). This is a test-harness path/artifact mismatch, not proof of production page failure.
- `node --check backend/staff-admin.ts`: not a valid TS check; Node parser fails at TS type annotation. No TypeScript compiler configured.
- No authenticated integration, browser, accessibility, performance, network or deployment test ran.

Git history shows at least an earlier commit `1826187` with `dist/realtime.js`, and commit `838ee48` adds Master Admin modules. Current tree intentionally/source-wise includes root `realtime.js`; test script supports root for that file, but `check-admin-ui.cjs` still hardcodes dist. Determine historical generated `dist` behavior from full history before deciding whether it is missing production artifact or obsolete test harness. Current root app references root static scripts; no required `dist` proven for direct static deployment.

## Minimal no-framework plan (proposed)
1. Add a documented Node-compatible static serving/test command only after confirming host paths. Existing browser tests should load entrypoints over HTTP and fail on 404/console errors.
2. Update UI harness to load repository-root source modules (or explicitly build dist consistently); avoid duplicate-source divergence.
3. Add schema-level snapshots/checks from tracked migrations, SQL lint/parser and TypeScript typecheck only if approved dependencies needed.
4. Use Supabase local/staging isolated test project for seeded synthetic accounts/data. Never run mutating verification scripts against live production by default.
5. Add Playwright only if dependency approval; viewport suite for customer/admin/POS and accessibility smoke. Store synthetic fixtures, never production exports.
6. CI should run JS syntax, static verification, asset URL checks, SQL checks, test suite and secret scan. Deploy pipeline must pin static files and retain rollback artifact.

## Sprint 01 test repair
`backend/check-admin-ui.cjs` now loads root `admin-modules.js` and `realtime.js` relative to `__dirname`, matching the checked-in static deployment architecture. Its test renderer now evaluates function component nodes instead of only traversing element children. New `backend/check-auth-otp.cjs` covers source-level OTP compatibility; `backend/check-static-assets.cjs` resolves local root-relative assets for all three entrypoints. Exact commands/results are in `SPRINT_01_VALIDATION.md`.
