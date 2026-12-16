# Agent coordination — BADUMA Sprint 01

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

## Completed changes
- Phase 01/02 audit documents captured in this branch; see commits after sprint commits are created.
- No application files changed yet.

## Pending integration requirements
- Agreed OTP length/verification contract and error response expectations.
- Test browser/viewport or explicit acceptance path.
- Staging project/test accounts for integration tests.
- Cloudflare environment injection and canonical host details.
