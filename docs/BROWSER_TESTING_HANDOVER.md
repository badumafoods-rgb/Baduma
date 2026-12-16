# Browser Testing Handover

## Reproducible smoke runner
`backend/browser-smoke.cjs` is an optional Playwright smoke runner. Start the app only against an isolated local/test environment, set `BADUMA_TEST_URL` to that URL, install Playwright plus its Chromium in a disposable environment, then run `node backend/browser-smoke.cjs`. All non-same-origin requests are blocked; the script checks HTTP/visible body/uncaught page errors and saves `browser-smoke.png` (or `BADUMA_SCREENSHOT` path). It does not test backend flows or prove responsive correctness. Do not use a URL that serves the live Supabase project, as local-origin app code still could contain production keys.

Updated 2026-12-16. Sprint 03 browser/device/responsive/accessibility/console checks were not run. The prior Sprint 02 probe found no Playwright, Puppeteer, jsdom, or Chromium executable. Re-probe the current environment before any attempt; if unavailable, run the mocked customer UI script and explicitly retain browser acceptance as blocked by testing environment. Use an isolated beta backend and synthetic records only. Never point browser tests at the hard-coded live Supabase client in `realtime.js`.

## Suggested isolated checks
- Customer: refresh with an in-progress synthetic cart, catalogue repricing, invalid/unavailable item removal, image failure fallback, duplicate checkout click, keyboard focus, mobile layout.
- Admin: role-appropriate navigation and notification settings using mocked backend responses only.
- POS: UI rendering only; never invoke real financial RPCs or bypass shift authorization. Sale integration is Codex-owned.
- Capture browser/version, viewport/device emulation, console/network errors and screenshots when available. Do not mark any check passed without executing it.

No browser results are claimed for Sprint 03.
