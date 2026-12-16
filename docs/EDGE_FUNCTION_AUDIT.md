# Edge Function Audit — 2026-12-16

Supabase lists two active functions, both `verify_jwt=true`. No invocation was performed to avoid production side effects. No function secret values were requested/read. Secret metadata API returned hashes/redacted metadata only; no secret values included in this report.

## `baduma-delivery-route` (active v2)
- Deployment metadata: active, JWT verification enabled, ESZIP bundle includes source map/source text.
- Behavior visible in deployed bundle: OPTIONS preflight; POST-only; requires Bearer token; verifies token with `auth.getUser`; numeric finite lat/lng bounds; reads `restaurant_settings` origin/free threshold/per-km rate; requires `BADUMA_OSRM_URL`; calls OSRM route endpoint, 7-second AbortSignal timeout, validates returned route, rejects >100km; calculates fee server-side using rounded meters/started kilometer beyond free threshold.
- Inputs: `{lat:number,lng:number}`. Output: `{km,fee}`. Errors: 400 invalid coordinate, 401 unauthenticated, 503 unavailable/configuration/timeout, 422 unsupported route.
- Dependencies: Supabase URL/anon key and `BADUMA_OSRM_URL`; public settings table; outbound route provider. These values were not retrieved. CORS currently `Access-Control-Allow-Origin: *`, with auth required; consider allowlisting hosted origin if endpoint is browser-only. No demonstrated rate limiting; abuse can generate upstream traffic. External outbound call behavior not run.
- Status: IMPLEMENTED BUT UNTESTED. Clarify if route fee is quote only and ensure checkout RPC never trusts client-supplied fee; migration 20261128 indicates final delivery distance/charge fields but deployed RPC code not fully examined.

## `baduma-staff-admin` (active v2)
- Deployment metadata: active, JWT verification enabled. Local source `backend/staff-admin.ts`, 67 lines. Function is intended to call Supabase Auth Admin API server-side using service key and authenticated caller context.
- Local source inspected at high level: CORS/request handling, authorization/header and caller API logic, generates random password, creates Auth staff account with app metadata, updates employee-related records. See source for operations. Deployed code bundle was not decoded into a clean source listing; exact deployed/local parity is unknown.
- Inputs/operations: create/update/disable user records as defined by source; function dependencies include Supabase Auth Admin and DB tables. Privileged key should remain Edge-only. No values disclosed.
- Required verification: exact operation allowlist/schema validation; role/permission escalation cases (manager cannot create peer manager or grant authority beyond self); staff role and active state claims; rollback/compensation on partial Auth/DB failure; audit log; duplicate username/email; password delivery; rate limiting; CORS. No live calls were made.
- Status: IMPLEMENTED BUT UNTESTED; deployed parity BLOCKED by bundle decoding.

## Other backend endpoints
No other local Edge Function source or scheduled job was found in tracked files. The public SQL RPC inventory is 32 functions, listed in `BACKEND_AUDIT.md`. Supabase job scheduler/cron configuration was not queried.
