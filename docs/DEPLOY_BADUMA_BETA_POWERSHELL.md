# BADUMA beta deployment runbook (PowerShell)

This runbook targets only the owner-provided isolated Supabase project `hwjkoxyeyehzqgskfqxe` and Cloudflare Pages project `baduma-beta`. It does not deploy to production or create projects. Do not run `supabase db reset`, `db pull` into the release, or apply the legacy aggregate `backend/realtime.sql` blindly to an existing hosted database.

## Release gate and required inputs

The current checkout has no clean, standalone baseline schema/migration history for an empty database, and the shift-aware POS RPC bodies are referenced by contract but absent from checked-in migrations. The add-on migration is blocked on reviewing those installed bodies. This package is therefore **not an authorized first-install empty-database bundle**. Use only a previously provisioned isolated beta whose schema has been verified against `docs/POS_API_CONTRACT.md`, `docs/ARENA_BACKEND_CONTRACTS.md`, and the migrations below. Keep the POS add-on UI disabled. Have the owner/operator confirm the beta project reference before every database command.

## PowerShell: checkout and safe target verification

```powershell
$ErrorActionPreference = 'Stop'
# Run from a Git checkout of release/baduma-command-04; do not assume C:\\work\\Baduma.
$Repo = (Get-Location).Path
if (-not (Test-Path (Join-Path $Repo 'realtime.js')) -or -not (Test-Path (Join-Path $Repo '.git'))) {
  throw "This folder is not a BADUMA Git checkout: $Repo. Clone release/baduma-command-04 first, then Set-Location to that checkout."
}
$Branch = git -C $Repo branch --show-current
if ($Branch -ne 'release/baduma-command-04') { throw "Expected release/baduma-command-04, found $Branch" }
git -C $Repo rev-parse HEAD
$Ref = 'hwjkoxyeyehzqgskfqxe'
$Pages = 'baduma-beta'
$ExpectedOrigin = 'https://baduma-beta.pages.dev'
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
# $Repo must be the actual checked-out repository root from the earlier block.
$Repo = (Get-Location).Path
$Stage = Join-Path $env:TEMP 'baduma-beta-pages'
if (-not (Test-Path (Join-Path $Repo 'realtime.js'))) { throw "BADUMA source not found at $Repo" }
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory $Stage | Out-Null
robocopy $Repo $Stage /E /XD .git node_modules .next .cache /XF .env .env.* baduma-config.json
$CopyExit = $LASTEXITCODE
if ($CopyExit -gt 7) { throw "robocopy failed with exit code $CopyExit; source was $Repo" }
if (-not (Test-Path (Join-Path $Stage 'realtime.js'))) { throw 'Staging copy is incomplete.' }

# Operator securely creates this file; never paste or print its key in the console.
$ConfigPath = Join-Path $Stage 'baduma-config.json'
if (-not (Test-Path $ConfigPath)) { throw "Create the reviewed beta config at $ConfigPath before deploy." }
$Config = Get-Content -Raw $ConfigPath | ConvertFrom-Json
if ($Config.environment -ne 'beta' -or $Config.siteOrigin -ne $ExpectedOrigin -or
    $Config.supabaseUrl -ne "https://$Ref.supabase.co" -or
    -not $Config.supabasePublishableKey.StartsWith('sb_publishable_')) {
  throw 'Beta config target mismatch; expected only the isolated project and Pages origin.'
}

# Avoid Wrangler's broad 31-permission interactive OAuth grant. Create a scoped Cloudflare API token
# for the existing account with only the Pages deployment permissions required by Wrangler
# (Cloudflare Pages: Edit; add only the minimum account-read permission if Wrangler requires it).
# Get the account ID from the Cloudflare dashboard; do not use a global API key.
$AccountId = Read-Host 'Existing Cloudflare account ID for baduma-beta'
if ($AccountId -notmatch '^[a-f0-9]{32}$') { throw 'Invalid Cloudflare account ID.' }
$SecureToken = Read-Host 'Scoped Cloudflare API token' -AsSecureString
$TokenPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureToken)
try { $env:CLOUDFLARE_API_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($TokenPtr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($TokenPtr); Remove-Variable SecureToken,TokenPtr }
$env:CLOUDFLARE_ACCOUNT_ID = $AccountId
try {
  # Use npx.cmd, not npx: PowerShell may block the npx.ps1 shim under execution policy.
  npx.cmd --yes wrangler pages deploy $Stage --project-name $Pages --branch beta
  if ($LASTEXITCODE -ne 0) { throw "Wrangler deploy failed: $LASTEXITCODE" }
} finally {
  Remove-Item Env:CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
  Remove-Item Env:CLOUDFLARE_ACCOUNT_ID -ErrorAction SilentlyContinue
}
```

If Wrangler opens the interactive OAuth permission screen, cancel it; do not grant the broad Developer Platform/account/DNS permission set for this Pages-only operation. Use a scoped API token through the secure prompt above. Do not run `node backend/scripts/check-hosted-beta.cjs` as a build step: it performs live hosted checks and requires protected synthetic account credentials. Run it separately only after the operator has supplied the isolated beta URL, publishable key, and synthetic test account through the approved secret mechanism; do not echo them.

Run the hosted smoke runner only with beta URL and anon key supplied as environment variables by the operator; do not echo them. Verify the deployed hostname and intended Supabase host in browser network tools before enabling staff use. The owner separately completes Namecheap DNS and custom-domain attachment for `https://baduma.ceyteq.online`; do not change DNS in this runbook. Keep test SMTP, synthetic records and isolated rollback bundle. Edge Function deployment/origin secrets are operator-managed and must not be copied into browser configuration.
