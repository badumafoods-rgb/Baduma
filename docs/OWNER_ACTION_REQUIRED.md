# BADUMA owner actions for Command 03

16 December 2026. Production changes require separate approval. All development and synthetic testing can continue locally while these actions are pending.

| Priority | Task | Owner action and permission | Verification |
| --- | --- | --- | --- |
| P0 | CDX-006, isolated beta | In [Supabase New Project](https://supabase.com/dashboard/new), use the BADUMA organization and create a separate Free project named `baduma-beta`, preferably ap-southeast-2. Organization owner or project-creation access is required. Confirm the checkout shows no charge. Share the new project reference and authorize the connection for this project. The current authorized account lists only production and no preview branches. | Confirm the two project references differ, beta has an empty database, and no production credentials or external webhooks are configured. Provision via the private schema-only baseline, reviewed migrations, and synthetic fixtures. |
| P0 | Beta hostname and DNS | Reserve `baduma.ctech.online` for isolated beta and give the release operator access to create a separate [Cloudflare Pages](https://dash.cloudflare.com/) project. DNS returned NXDOMAIN for the hostname and an external authoritative SOA for `ctech.online`; the connected BADUMA Cloudflare account has no matching zone. Use the existing DNS provider for this subdomain. | In the approved beta Pages project, open Custom domains → Set up a custom domain and enter `baduma.ctech.online`. At the current DNS provider add **CNAME**, name **baduma**, target **the exact `<beta-project>.pages.dev` hostname shown in Pages**. There is no verified target until the beta project exists. Verify Pages reports Active and HTTPS serves the beta marker. The existing Worker and public preview are separate. |
| P0 | CDX-007/008, hosted Auth | In the **beta** project, Authentication → URL Configuration, set Site URL to the approved beta origin and add the exact `https://baduma.ctech.online/customer/` callback once the origin serves the beta. Before DNS activation use the actual temporary isolated beta origin and its exact callback instead. Enable email confirmation. Set Email OTP length to 8, expiry to 3,600 seconds and resend interval to 60 seconds under Email provider settings. In the confirmation and magic-link templates render the code with `{{ .Token }}`. Project Auth settings write permission is required. | A synthetic customer receives an eight-digit code and can register, log in, persist a session, and sign out. Check invalid, expired and reused codes, throttling and the final browser origin. Leave production Auth configuration unchanged. |
| P0 | Hosted SMTP test inbox | For a first hosted smoke test, authorize one controlled organization-member mailbox and use the built-in SMTP service within its limits. For external beta testers, verify the sending domain with the selected transactional provider, add the provider-issued SPF/DKIM DNS values and configure its host, port, user, password and verified From address in Supabase Authentication → Emails → SMTP Settings. DNS zone and Auth settings permissions are required. Store credentials directly in the provider dashboard or authorized runner secret store. | Verify the sender domain, successful delivery to the controlled inbox, the expected From address and absence of redirects to a production origin. |
| P0 | CDX-009, recovery | In production Supabase, Project → Database → Backups, confirm available points and retention with read access. The organization reports Free. If no restore point is offered, authorize a DBA to export with the official Supabase CLI using the production connection only for the read-only dump steps below. Owner or DBA secure backup access is required. | Record the recovery point, tool/database versions, SHA-256, storage location and retention owner privately. Restore to an approved separately isolated PostgreSQL/Supabase target and verify row counts, policies/grants, migration history and Auth/storage coverage. |
| P1 | CDX-010, hosted Realtime | After beta provisioning, authorize synthetic staff/customer sessions and enable only the tables required by the paired UI under the beta `supabase_realtime` publication. Preserve per-role RLS. | Run the hosted beta smoke with the synthetic account first in subscription-only mode, then with a fixture order. Verify staff queue events, reconnect recovery, no duplicate handler, auth expiry and isolation between customers. |
| P1 | POS financial authority | Confirm whether regular Managers receive a dedicated report permission or existing master-admin-only access remains. Specify who can approve manual discounts, maximum rupee or percentage limits, and who may void before or after settlement. Confirm whether a post-payment void requires a refund or compensating entry and what expense types affect a till. | Verify role matrix and supervisor approval from cashier/steward sessions before adding financial actions. Existing report privacy stays in effect. |
| P1 | Pickup and kitchen routing | Confirm pickup pay-at-counter, prepayment, or both, plus collection proof and cancellation handling. Confirm actual kitchen department names, which product goes where, and whether all POS sales create tickets or only orders explicitly sent to kitchen. Decide whether multi-department Ready requires every ticket to finish. | Stage the workflow with a customer collection scenario and a synthetic two-department order using the agreed rules. |

## Beta bundle and Edge configuration

Serve `baduma-config.json` from the beta origin. Set `environment` to `beta`, `siteOrigin` to the exact selected origin and `supabaseUrl` to the new project URL. Use its publishable key only. Set the beta staff Edge Function's `BADUMA_ALLOWED_ORIGIN` to that same origin. Configure `BADUMA_OSRM_URL` with an approved staging routing endpoint for synthetic coordinates. Keep production and beta credentials, mailbox handling and outbound notifications separate. If hosting through a separate Sites project instead of the recommended Pages project, use the records returned by that specific project's custom-domain setup. The current public Ordering Preview has no custom domain attached and provides no verified DNS destination for this proposal.

## Private backup procedure

Use the Supabase CLI installed in the approved DBA runner. Inject `BADUMA_PROD_DB_URL` securely there, using the connect settings for production. Use a private directory, never a repository checkout:

```sh
umask 077
mkdir -p "$BADUMA_PRIVATE_BACKUP_DIR"
supabase db dump --db-url "$BADUMA_PROD_DB_URL" -f "$BADUMA_PRIVATE_BACKUP_DIR/roles.sql" --role-only
supabase db dump --db-url "$BADUMA_PROD_DB_URL" -f "$BADUMA_PRIVATE_BACKUP_DIR/schema.sql"
supabase db dump --db-url "$BADUMA_PROD_DB_URL" -f "$BADUMA_PRIVATE_BACKUP_DIR/data.sql" --data-only --use-copy
(cd "$BADUMA_PRIVATE_BACKUP_DIR" && sha256sum roles.sql schema.sql data.sql > SHA256SUMS)
```

Capture the migration ledger separately when required by the approved restore plan. Export Storage object bytes separately if used, and inventory project settings and Auth configuration independently. Store all backup material encrypted in owner-controlled storage. For rehearsal restore only to the verified separate destination, using the official Supabase restore workflow, and validate roles, schemas, representative records and permissions. Production recovery remains unverified until the owner supplies a successful restore record. The public GitHub branch contains no production-derived snapshot.

## Pickup and kitchen contract pending decisions

Proposed customer pickup uses a distinct fulfilment mode, creates an online kitchen ticket, advances through accepted, preparing and ready, and closes only after an authorized staff member verifies collection and the agreed payment state. It uses no driver assignment, route fee or COD settlement. Keep legacy delivery and dine-in values intact until migration and Arena contract are paired.

For department routing, use catalog product-to-department mapping and per-line work on the existing order ID. Use the existing restricted queue for unassigned work. Do not treat a paid POS bill as unpaid or reopen its financial state just to create a kitchen ticket. If the owner chooses mandatory multi-department completion, aggregate ticket completion before setting an online order Ready.

## References

- [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Supabase Auth redirects](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase hosted Auth smoke tests](https://supabase.com/docs/guides/auth/testing-auth-flows)
- [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase backup and restore](https://supabase.com/docs/guides/platform/backups)
