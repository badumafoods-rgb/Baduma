# BADUMA beta deployment runbook (PowerShell)

This runbook targets only the owner-provided isolated Supabase project `hwjkoxyeyehzqgskfqxe` and Cloudflare Pages project `baduma-beta`. It does not deploy to production or create projects. Do not run `supabase db reset`, `db pull` into the release, or apply the legacy aggregate `backend/realtime.sql` blindly to an existing hosted database.

## Release gate and required inputs

The current checkout has no clean, standalone baseline schema/migration history for an empty database, and the shift-aware POS RPC bodies are referenced by contract but absent from checked-in migrations. The add-on migration is blocked on reviewing those installed bodies. This package is therefore **not an authorized first-install empty-database bundle**. Use only a previously provisioned isolated beta whose schema has been verified against `docs/POS_API_CONTRACT.md`, `docs/ARENA_BACKEND_CONTRACTS.md`, and the migrations below. Keep the POS add-on UI disabled. Have the owner/operator confirm the beta project reference before every database command.

## PowerShell: checkout and safe target verification

```powershell
$ErrorActionPreference = 'Stop'
$Repo = 'C:\work\Baduma'
$Ref = 'hwjkoxyeyehzqgskfqxe'
$Pages = 'baduma-beta'
$ExpectedOrigin = 'https://baduma-beta.pages.dev'
Set-Location $Repo
git fetch origin
git switch release/baduma-command-04
git pull --ff-only origin release/baduma-command-04
git rev-parse HEAD
if ((supabase projects list --output json | ConvertFrom-Json | Where-Object { $_.id -eq $Ref }).Count -ne 1) { throw 'Isolated beta Supabase project was not uniquely verified; stop.' }
```

Before `supabase db push`, review the pending list with the operator, verify migrations were applied to a disposable local/staging database and the installed POS function bodies were audited. Only then:

```powershell
supabase link --project-ref $Ref
supabase migration list --linked
# Stop unless the linked reference printed by the CLI is exactly $Ref and every migration is reviewed.
supabase db push --linked
```

The checked-in migration sequence is `20261216000100` through `20261216000900` under `backend/migrations/`; it includes settlement read scope, POS table checkout, handover validation, rejection reasons, kitchen queue, legacy driver-shift guard, counted opening float, fee rounding, and driver completion replay. Apply only after verifying its prerequisites on the isolated beta. Counted opening requires `baduma_pos_start_counted_shift` migration `20261216000700`; enable it in the beta static config only after that migration is recorded as applied.

## Static Pages bundle

The repository is a static site at its root; there is no compiled `dist` directory. Build a separate staged directory from the release branch, never deploy `.git`, credentials or local config. Place the reviewed beta-only `/baduma-config.json` in that staged directory with `environment: beta`, exact `siteOrigin`, the isolated Supabase URL and the beta anon/publishable key from protected operator storage. Never commit the key.

```powershell
$Stage = Join-Path $env:TEMP 'baduma-beta-pages'
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory $Stage | Out-Null
robocopy $Repo $Stage /E /XD .git node_modules .next .cache /XF .env .env.* supabase/.temp
if ($LASTEXITCODE -gt 7) { throw "robocopy failed: $LASTEXITCODE" }
# Operator writes the isolated beta config securely to $Stage\baduma-config.json here.
node backend/scripts/check-hosted-beta.cjs
npx wrangler pages deploy $Stage --project-name $Pages --branch beta
```

Run the hosted smoke runner only with beta URL and anon key supplied as environment variables by the operator; do not echo them. Verify the deployed hostname and intended Supabase host in browser network tools before enabling staff use. The owner separately completes Namecheap DNS and custom-domain attachment for `https://baduma.ceyteq.online`; do not change DNS in this runbook. Keep test SMTP, synthetic records and isolated rollback bundle. Edge Function deployment/origin secrets are operator-managed and must not be copied into browser configuration.
