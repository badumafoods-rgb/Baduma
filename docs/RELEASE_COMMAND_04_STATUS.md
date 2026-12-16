

## Follow-up regression repair

On 2026-12-16, the counted-opening frontend was exercised in a beta-config synthetic harness. That test caught two integration defects: the digit-validation regex was over-escaped and denomination inputs were sent to PostgreSQL as strings although migration `20261216000700` requires JSON numbers. Both were fixed. `backend/check-frontend-ui.cjs` now tests 13 denomination inputs, valid opening enablement, integer numeric payload shape, the shift-aware close payload, and receipt RPC using synthetic mocks. The full source-level regression set was rerun; see the session report for exact results. No hosted database calls were made.
