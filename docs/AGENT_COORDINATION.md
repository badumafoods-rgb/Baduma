# Agent coordination — BADUMA Sprint 01

## Codex Command 02 handoff — 2026-12-16

Backend contracts and executable evidence are in draft PR #2 and [ARENA_BACKEND_CONTRACTS.md](ARENA_BACKEND_CONTRACTS.md). The realtime source was identical on Arena and Codex at the start. Arena advanced to `3980cb6` during the sprint. The Codex shared-file reconciliation retains the Arena mobile navigation, POS keypad, quantity clamps, and settlement status display while using the shift-aware checkout and verified nullable one-to-one embed. The admin harness preserves the new Arena assertions and waits for a loopback-only config fixture. The unchanged Arena POS VM harness still assumes the old transport; use the paired Chromium flow or update its mock to workspace/checkout/receipt. Other Arena frontend files remain on Arena’s branch.

Coordinate these release-sensitive pairs: rejection form and migration 20261216000400, driver shift/pickup/arrival and migration 20261216000600, static per-origin config and the staff Edge origin setting. Kitchen has a restricted read and transition API; add the UI and employee permission option when accepted. Avoid exposing the kitchen role through broad order-read permissions solely to receive events. The cash relation is one-to-one and nullable.

## Independent frontend optimization — 2026-12-16
After `537a9c6`, source-level UI refinements added readable 8px minimum premium captions, 44px action targets, responsive CSS review, and source regression assertions. `docs/FRONTEND_OPTIMIZATION_REPORT.md` records safe performance/accessibility findings and limits.

Codex ownership remains unchanged: database/security/RPC, POS sale integration/shift authorization, order rejection reason persistence, pickup, Realtime, isolated beta backend/config, and hosted Auth contract. Arena did not modify backend financial operations or contracts. Never test against the pinned live Supabase project. OTP frontend remains compatible with six or eight digits pending Codex contract verification.

Updated 2026-12-16. Scope: Arena branch `arena/9bc4be5f-baduma`; no merge/deploy.

| Workstream | Assigned | Files | Dependencies | Status |
|---|---|---|---|---|
| Audit documentation/register | Arena | `docs/*.md` | none | Prepared for commit |
| Admin UI harness root-source correction | Arena | `backend/check-admin-ui.cjs` | source modules at root; no build required | In progress |
| OTP form length/input compatibility | Arena | `email-auth.js`, tests/docs | Backend agent must agree configurable OTP length contract; no production Auth changes | Planned |
| Customer/admin frontend fixes | Arena | existing frontend JS/CSS + tests | browser/test environment; backend-dependent bugs routed to Codex | Pending baseline |
| RLS settlement read risk | Codex | SQL migration/policy tests (avoid editing concurrently) | isolated staging; owner approval | Assigned; Arena will not touch |
| SQL authorization/POS/realtime/kitchen/delivery | Codex | database functions/migrations/diagnostics | owner requirements + staging | Assigned |
| Infrastructure/release/Cloudflare | ChatGPT/owner | provider configuration | secure token injection | Blocked |

## Shared-file coordination
Arena will not modify `backend/realtime.sql`, `backend/admin-permissions.sql`, or production database/Auth settings. OTP UI is limited to frontend; backend contract must settle acceptable OTP length before final merge. If Codex begins editing a file listed for Arena, coordinate before simultaneous edits.

## Files changed in Sprint 01
`backend/check-admin-ui.cjs`, `backend/check-auth-otp.cjs`, `backend/check-static-assets.cjs`, `email-auth.js`, `icons/app-192.png`, `docs/MASTER_BUG_REGISTER.md`, and coordination/test/auth/frontend audit notes. Codex-assigned SQL/RLS files remain untouched.

## Completed changes
- Audit documentation and master register committed and pushed in `0b760a7`.
- Admin UI harness now loads the checked-in root source and traverses functional UI nodes; verification passes.
- OTP UI copy is length-neutral and accepts numeric six- or eight-digit configurations without changing Supabase Auth settings; backend contract still pending.
- Added local static asset validation and restored missing Apple touch icon using the same embedded manifest artwork.

## Pending integration requirements
- Backend agent to confirm allowed OTP length(s), alphabet, expiry and expected error contract.
- Codex to define POS shift/checkout RPC contract; current UI calls order RPC that rejects POS mode (BAD-POS-003).
- Codex to define rejection-reason parameter/storage and permitted transitions (BAD-ORD-002).
- Owner/Codex to agree pickup channel representation (BAD-CUST-002).
- Owner/Codex to define kitchen role/department/queue API.
- Browser runner and isolated backend for screenshot/viewport acceptance; no browser binary exists in this environment.
- Staging project/test accounts for integration tests.
- Cloudflare environment injection and canonical host details.

## Sprint 01 commits
- `0b760a7` — preserve audit documents and add bug register (pushed).
- `8e1f0ad` — admin harness uses canonical source roots (pushed).
- `dc66c7a` — OTP frontend compatibility and source regression check (pushed).
- `eb19789` — reuse existing manifest art for missing touch icon, asset-reference check, sprint verification record (pushed).

## Command 03 handoff

Codex added backend migrations and isolated regression coverage. Arena should pair the counted-opening RPC with the denomination-entry UI and preserve the exact request UUID and original values across retries. Preserve the captured PNG and original payment metadata on delivery retries. No customer or staff UI design files changed for Command 03. Use the new [contracts](ARENA_BACKEND_CONTRACTS.md) and [owner action register](OWNER_ACTION_REQUIRED.md) before hosted acceptance.
