# Reproduce the BADUMA sandbox

The schema snapshot was assembled on 16 December 2026 from read-only PostgreSQL catalogs on the authorized BADUMA project. It includes 23 public tables, 122 constraints, 38 indexes including backing indexes, 39 RLS policies, 55 application functions across public and private schemas, trigger definitions, application grants and the 13-table Realtime publication. The application schema reflects all 15 previously applied migrations through `20261128095000`. The historical migration SQL files are unavailable in this repository. This setup restores catalog structure and then applies the Codex migration chain. It does not replay production seed data.

The runner starts real PostgreSQL and PostgREST on IPv4 loopback only, in a fresh scratch data directory, and signs only synthetic users. The schema includes the Auth helper definitions and a minimal synthetic foreign-key target in `auth.users`. The optional Auth phase runs GoTrue with its actual migrations in a second local database and an SMTP capture server. Browser fixtures mirror only synthetic Auth identities into the application database. Hosted Storage, Realtime WebSocket service and Edge runtime hosting are outside that fixture. Realtime publication is exercised with pgoutput. The deployed delivery route source is run with a local HTTP relay, real GoTrue/PostgREST and synthetic OSRM.

The catalog-derived SQL remains in the authorized local sandbox and is not in the public repository. An authorized operator supplies an equivalent schema-only snapshot through `BADUMA_SCHEMA_SNAPSHOT`; it must bootstrap the local roles, the Auth foreign-key fixture and helper functions, application routines and grants, and the Realtime publication. The optional deployed Edge source is a separate authorized input through `BADUMA_EDGE_ROUTE_SOURCE`. Do not export production rows.

## Commands

Install tools in scratch. Use Node 24, PostgreSQL 17, PostgREST 13.0.7, and GoTrue 2.199.0 for the optional Auth check. A system PostgreSQL installation works by setting its binary directory.

```sh
BASE=/tmp/baduma-sandbox
mkdir -p "$BASE"
npm install --prefix "$BASE" @embedded-postgres/linux-x64@17.9.0-beta.16 pg@8.16.3 \
  smtp-server@3.16.1 @supabase/supabase-js@2.95.3 playwright-core@1.58.2
export BADUMA_PG_MODULE="$BASE/node_modules/pg"
export BADUMA_PG_BIN="$BASE/node_modules/@embedded-postgres/linux-x64/native/bin"
export BADUMA_POSTGREST_BIN="$BASE/postgrest"
export BADUMA_SCHEMA_SNAPSHOT="$BASE/private-schema.sql"
BADUMA_VERIFY_RESTORE=1 node backend/sandbox/run.cjs
```

Use official PostgREST v13.0.7 and Supabase Auth v2.199.0 Linux release archives for the binaries. For Auth, set `BADUMA_AUTH_BIN`, `BADUMA_AUTH_MIGRATIONS` to the directory beside it, and `BADUMA_SMTP_MODULE` to the installed module. Set `BADUMA_SUPABASE_MODULE` and `BADUMA_EDGE_ROUTE_SOURCE` to test the delivery route. Optional `BADUMA_BROWSER_WEB_ROOT` points to the static Arena checkout at `3980cb6`; the test serves the Codex realtime integration over it. Set `BADUMA_PLAYWRIGHT_MODULE`, `BADUMA_SUPABASE_UMD` (installed UMD browser bundle), and `BADUMA_CHROMIUM` where needed. `BADUMA_BROWSER_SCREENSHOTS` optionally selects the screenshot directory. The browser runner blocks external network and WebSocket connections. It never calls a hosted BADUMA project.

## Applied-history boundary

Verified migration versions: `20261113075909`, `20261113080946`, `20261113081551`, `20261117212753`, `20261117214546`, `20261118002855`, `20261118004548`, `20261118010731`, `20261118010751`, `20261118014712`, `20261118015032`, `20261118021346`, `20261118022105`, `20261127225716`, `20261128095000`. Reconcile any later schema drift before staged application.
