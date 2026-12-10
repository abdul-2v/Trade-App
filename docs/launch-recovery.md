# Launch recovery and verification checklist

The web and native clients share a single database. Repository backups and database migration history are **not** customer data backups.

## Before launch
- Confirm the database subscription and available backup retention in Supabase Dashboard > Database > Backups. Automatic daily backups are not included in the current Free plan. Do not assume a backup exists until its timestamp and recoverability have been checked.
- Arrange encrypted off-site logical exports using the supported Supabase CLI database dump procedure, or approve a plan with managed backups. Store encryption keys separately and restrict access to the owner/recovery operators. Never commit dumps, connection strings, passwords, service-role keys or customer documents to GitHub.
- Back up Storage object contents separately, including chat attachments, certificates and invoice documents. A database backup contains metadata, not the stored object contents.
- Record the backup date, schema/migration version, storage inventory and checksum. Agree recovery point and recovery time objectives with the business owner.
- Restore into an isolated staging project first. Verify identity, RLS, invoice links, messages, appointment times and private document access. Do not point production clients at the restore until validation and approval are complete.
- Review leaked-password protection in Supabase Auth. Confirm the selected subscription supports the feature and enable it where available.

## Regression checks
Run the repository CI checks, then as an authorised database administrator run:
- `supabase/tests/tradarr_launch_security_read_only.sql`
- `supabase/tests/tradarr_cross_account_read_only.sql`
- `supabase/tests/tradarr_invoice_guard_synthetic.sql` (temporary table only, rolled back)

Check real authenticated workflows on a staging build in desktop and mobile browsers, iPhone and Android: post/accept a job, book and reschedule a visit, approve a quote, edit and issue an invoice, exchange messages and read receipts, validate active-assignment map privacy, switch accounts and sign out on only one device. Use two test accounts, no genuine customer contact details and no live payment or notification recipients.

## Incident response
Stop risky writes, preserve logs without sensitive payloads, identify the failing release or migration, and validate the recovery candidate in staging. Roll back the app/web release when safe; use a reviewed forward database migration rather than blindly reversing a schema change that might have changed data. Re-run the cross-account and workflow checks before reopening.

Reference: https://supabase.com/docs/guides/platform/backups

Status: runbook prepared; an actual backup, encrypted storage export and restore drill have not yet been verified.
