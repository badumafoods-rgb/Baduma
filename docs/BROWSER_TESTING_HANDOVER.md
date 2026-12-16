# Browser Testing Handover

Updated 2026-12-16. Sprint 03 browser/device/responsive/accessibility/console checks were not run. The prior Sprint 02 probe found no Playwright, Puppeteer, jsdom, or Chromium executable. Re-probe the current environment before any attempt; if unavailable, run the mocked customer UI script and explicitly retain browser acceptance as blocked by testing environment. Use an isolated beta backend and synthetic records only. Never point browser tests at the hard-coded live Supabase client in `realtime.js`.

## Suggested isolated checks
- Customer: refresh with an in-progress synthetic cart, catalogue repricing, invalid/unavailable item removal, image failure fallback, duplicate checkout click, keyboard focus, mobile layout.
- Admin: role-appropriate navigation and notification settings using mocked backend responses only.
- POS: UI rendering only; never invoke real financial RPCs or bypass shift authorization. Sale integration is Codex-owned.
- Capture browser/version, viewport/device emulation, console/network errors and screenshots when available. Do not mark any check passed without executing it.

No browser results are claimed for Sprint 03.
