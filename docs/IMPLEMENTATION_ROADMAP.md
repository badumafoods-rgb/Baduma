# Implementation roadmap (Phase 02 audit outcome)

## P0 — Production safety/security (approval required)
1. **High:** correct overly broad `cash_settlements` SELECT policy in staging first; design owner/rider/authorized cashier/admin visibility and prove negative cases. No production edit now. (Codex)
2. Fix auth configuration after canonical URLs and inbox confirmed; align 8-digit OTP UI copy. (ChatGPT/owner approval + Arena simple UI)
3. Investigate Realtime db/replication connection state and confirm actual subscription behavior on staging. (Codex/Supabase)
4. Confirm Cloudflare read-only audit and backup/restore/recovery capability. (ChatGPT/owner)

## P1 — Functional controls
5. Server-side order transition/rejection reason and assignment matrix test, including illegal transitions. (Codex)
6. POS open/close, shift float policy (currently 0 accepted), role-scoped finance visibility, discount/void and payment concurrency tests. (Codex)
7. Establish kitchen role/departments/queue definition; document which operations existing generic order views support. (Codex + owner)
8. Compare Edge deployed `baduma-staff-admin` bundle to local source; verify provisioning partial-failure behavior and permission delegation. (Codex)
9. Verify route quote/fee setup and checkout price authority; confirm `BADUMA_OSRM_URL` configured by name only. (Arena/Codex)

## P2 — Maintainability and experience
10. Repair test harness path and create reproducible static packaging checks. (Arena)
11. Browser walkthroughs at mobile/tablet/desktop; accessibility/error states; make imagery lazy-load after measurement. (Arena)
12. Reconcile local SQL artifacts with remote 15 migration records and produce canonical baseline/safe migration sequence. (Codex)

## P3 — Scope decision
13. Decide whether customer saved multiple addresses, dedicated kitchen app, driver background GPS, mileage-based invoice, inventory and scheduled jobs are required; current schema/source do not prove them. Do not create unrequested tracking or messaging.

No implementation or production configuration change is authorized by this audit. First implementation target after approval: staging-only policy fix for settlement read exposure, paired with automated negative RLS test; if no staging DB is available, set up isolated test environment first.
