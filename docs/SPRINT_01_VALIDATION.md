# Sprint 01 validation record

## Changes and original root causes

### BAD-TEST-001 — admin UI harness
- Original: `node backend/check-admin-ui.cjs` threw ENOENT for `dist/admin-modules.js`.
- Cause: test assumed generated `dist/` files; README and HTML entrypoints serve `admin-modules.js` and `realtime.js` from repository root, with no build step. The mock text walker also did not evaluate function-valued UI components, so parts of the intended assertions could not inspect rendered contents.
- Fix: load root source relative to test file; evaluate function-component nodes in its virtual tree. No assertions were removed and no placeholder bundles created.
- Result: PASS, verifies Master navigation, driver/cashier visibility restrictions, staff permissions and product editor.

### BAD-AUTH-001 — variable OTP length
- Original: Supabase Auth metadata showed eight digits; OTP UI had a six-digit-only copy, pattern and maxlength.
- Fix: generic “verification code” copy, numeric input supports the currently observed eight digits and the prior six-digit configuration, length range 6–8, only 6 or 8 digits accepted by HTML pattern, strips non-digits and caps pasted input at eight. Server Auth settings untouched. Backend agent must confirm final supported length before final integration.
- Result: OTP static regression test checks copy, constraints, sanitization, verification call and valid/invalid code lengths. This is not an actual Auth/OTP integration test.

### BAD-PWA-001 — missing icon asset
- Found during entrypoint asset check: all three entrypoints referenced `/icons/app-192.png`, absent from working tree. Added a 192×192 PNG converted from the existing first embedded webmanifest icon (not new/replacement branding).
- Result: all local root-relative script/style/manifest/icon references in three entrypoints resolve.

## Reproducible commands/results

```sh
for f in *.js food/*.js backend/*.cjs; do node --check "$f"; done
node backend/verify-client.cjs
node backend/check-admin-ui.cjs
node backend/check-auth-otp.cjs
node backend/check-static-assets.cjs
git diff --check
```

All commands passed on this run (2026-12-16). Sprint commits: audit/register `0b760a7`; admin UI harness `8e1f0ad`; OTP correction `dc66c7a`; PWA icon/static asset check and verification record `eb19789`. All pushed to `arena/9bc4be5f-baduma`. `node --check backend/staff-admin.ts` is not included: Node does not parse TypeScript directly and no TypeScript toolchain is installed/configured. No `npm test`, build, browser UI, visual screenshot, live Auth, Supabase RPC or production deployment test was run. Static assets check verifies repository paths, not remote CDN availability.
