# BADUMA static environment configuration

Serve `/baduma-config.json` at the same origin as the app. Generate it during packaging or inject it with the static host. Return `Content-Type: application/json` and `Cache-Control: no-store`. Use the exact browsing origin without a trailing slash.

```json
{
  "environment": "beta",
  "siteOrigin": "https://example.invalid",
  "supabaseUrl": "https://abcdefghijklmnopqrst.supabase.co",
  "supabasePublishableKey": "sb_publishable_REPLACE_WITH_ISOLATED_PROJECT_KEY"
}
```

`local` and `test` accept loopback for both endpoints. `beta` and `production` require HTTPS and a Supabase project endpoint. Beta rejects the production project. Production requires that project and explicit origin configuration. The loader rejects invalid, absent or redirected config, mismatched site origins and non-anon legacy keys. Project service secrets belong only in server-side secret storage. Nonproduction pages display their environment.

The same static bundle can be packaged on Cloudflare Free or a future Hetzner host. Beta needs isolated Auth redirect configuration, synthetic fixtures, paired migrations and staging-only Edge credentials. Keep configuration files for environments separate. Before release, inspect browser network requests for the intended host, and roll back to a prior **isolated** version if the check fails.

For staff management also set the staged Edge Function's `BADUMA_ALLOWED_ORIGIN` to the same exact beta origin. The function fails closed on absent or malformed origin configuration. Local Edge checks covered invalid/missing origin, cross-origin denial, valid preflight and invalid session. Keep the tested previous isolated bundle and function configuration for rollback. The beta must use an isolated project with test SMTP and synthetic records.
