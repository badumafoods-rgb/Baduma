# Auth and email OTP diagnostics — 2026-12-16

## Actual configuration metadata
Email auth enabled; phone auth disabled; signup enabled; email auto-confirm disabled; OTP length is **8**; OTP lifetime is 3600 seconds; site URL `http://localhost:3000`; redirect allow-list is empty. SMTP host/port/sender/user are reported unset. Current public HTML identifies the preview domain `baduma-ordering-preview.spiffybard257.chatgpt.site`, but preview/production target was not independently fetched and Cloudflare remains unavailable.

## Root cause / impact
Hosted OTP callback configuration is inconsistent with the configured localhost Site URL and empty allow-list. Expected hosted redirect may be rejected or point to localhost. Independently, `email-auth.js` asks users to enter a **6-digit code** and displays “6-digit code,” inconsistent with server-reported 8-character OTP length; this is a concrete UX bug likely to cause failed verification. SMTP provider delivery is not established from metadata; unset project-level SMTP config may mean platform defaults, so actual delivery failure is not proven. Do not state SMTP is definitively unavailable without a safe test inbox.

## Source flow
`email-auth.js` calls `db.auth.signInWithOtp` using email and `emailRedirectTo: location.origin + '/customer/'`, then `verifyOtp` and profile upsert. Password login, forgot/reset UI are present. Auth persists session through Supabase JS client defaults. Staff accounts are Auth users provisioned by Edge function; numeric employee access codes are not established by schema or source evidence in this pass.

## Proposed correction (not applied)
After owner confirms canonical production and staging origins, set Auth Site URL to the canonical production origin and add exact redirect destinations for `/customer/` plus separately authorized staging callback(s); do not use wildcards or localhost in production allow-list. Configure a verified transactional SMTP sender if desired, with credentials stored only in Supabase secrets. Align code entry UI with actual OTP length (or deliberately change Auth length after approval). Validate with a synthetic authorized test address; verify signup, login, resend throttling, expiry, invalid code, callback, session refresh/logout and password recovery. Do not change production Auth configuration without authorization.

## Sprint 01 frontend correction
`email-auth.js` now uses length-neutral text and permits the currently reported 8-digit code plus the prior 6-digit variant while backend contract is coordinated. It accepts numeric input only, strips non-digits, limits paste to 8, and validates exact supported lengths 6 or 8. Auth production settings are unchanged. Regression test `node backend/check-auth-otp.cjs` passes; this confirms source contract only, not real email/OTP delivery.
