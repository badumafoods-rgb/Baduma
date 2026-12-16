# Backup, restore and rollback verification

The local runner with `BADUMA_VERIFY_RESTORE=1` shuts down the synthetic cluster, copies it into a second scratch directory, compares a deterministic checksum of every regular file, starts the restored copy and verifies order, settlement and shift counts and the patched policy. This is a same-version PostgreSQL 17.9 drill.

Production backup retention, backup access and a restorable production recovery point remain unverified. An authorized owner or release operator must select a recovery point, confirm retention and restore it into an approved isolated environment with access controls for any real records. Keep release blocked until restore verification is documented. This sprint used catalog metadata and synthetic data only.

Cloudflare account metadata previously confirmed Worker v12 active, with earlier versions listed. The Sites preview has its own publication history. A deploy or rollback permission exercise remains pending. For beta, retain the prior isolated application bundle and its compatible schema. Roll back the published application only to a build that targets the isolated project. The settlement policy should use a verified forward correction if needed. Restoring broad financial visibility is not a safe rollback.
