# BADUMA eight-digit Auth contract

Hosted metadata reported by Arena: eight numeric digits, 3,600-second expiry, localhost Site URL, no redirect allow-list and no verified custom SMTP. Production settings were left untouched. Final staged UI should use eight numeric digits and submit `verifyOtp({email, token, type:'email'})` after `signInWithOtp`. Normalize email and require the expected token length without converting it to a number. Preserve leading zeros. Use the hosted cooldown and show a rate-limit message for 429. Invalid/expired codes need a fresh challenge when retrying fails. Confirm a session before entering protected screens.

Customer OTP, password and recovery render through the customer Auth module. Staff admin currently uses password sign-in with an email/username mapping. Numeric employee-code authentication remains a separate contract. Keep the Arena dual-length fallback while legacy preview versions are in circulation.

For staging, allow exactly the staging customer callback and configure a staging-only SMTP relay or captured test inbox. Canonical production origins and SMTP changes require owner approval. See [sandbox setup](SUPABASE_SANDBOX_SETUP.md) for the optional real GoTrue and SMTP sink checks.

Local verification passed with GoTrue v2.199.0 and captured SMTP, including wrong/expired code, resend throttling, one-time consumption, account session establishment, logout and refresh-token rejection. Chromium confirmed customer signup with the delivered eight-digit code and session persistence after a reload, and staff password sign-in. This evidence uses no hosted inbox or hosted Auth configuration.
