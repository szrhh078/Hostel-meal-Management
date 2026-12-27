# HMS Pro Advanced Setup & Release Checklist

## Current state

This package adds the Advanced Operations Hub UI and a database migration for joining codes, guest meals, meal-off requests, hostel chat, notifications, living expenses, cash ledger, and audit-log storage. It also includes a server-side encrypted Google Drive backup Edge Function.

**The live Supabase project was INACTIVE (paused) when this package was prepared. The migration was not applied and no live database changes were made.** Resume the project and inspect the schema/migration history before applying `supabase/advanced_platform_migration.sql`.

## Database migration

1. Open the Supabase SQL Editor for the HMS-Pro project.
2. Confirm the project is active and that the existing `private.is_hostel_member`, `private.has_hostel_role`, `public.member_role`, `public.hostel_members`, `public.residents`, and existing composite unique keys match the migration assumptions.
3. Review `supabase/advanced_platform_migration.sql` carefully.
4. Apply it once as a versioned migration using the Supabase CLI or Dashboard migration workflow.
5. Run RLS tests using separate owner, manager, accountant, and resident accounts. In particular, verify cross-hostel isolation, resident-owned meal-off requests, role changes, join-code RPCs, and chat access.

The migration is additive. It does not drop existing tables or erase existing records. Do not run it repeatedly if policies or functions have been manually modified; inspect migration state first.

## Google Drive backup configuration

The Edge Function is provided at `supabase/functions/daily-backup/index.ts`. It exports one encrypted backup file per hostel and records each result in `backup_runs`. It is not deployed or scheduled by this source package.

Create a Google Cloud OAuth client with the Google Drive API enabled. Authorize the Drive scope `https://www.googleapis.com/auth/drive.file`, then obtain a refresh token for the Google account that owns the backup folder.

Set these Supabase Edge Function secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side secret only; never place in Vite env vars)
- `BACKUP_CRON_SECRET` (long random secret sent in `x-backup-secret`)
- `BACKUP_ENCRYPTION_KEY` (base64 encoding of exactly 32 random bytes; store separately from Drive)
- `GOOGLE_DRIVE_CLIENT_ID`
- `GOOGLE_DRIVE_CLIENT_SECRET`
- `GOOGLE_DRIVE_REFRESH_TOKEN`
- `GOOGLE_DRIVE_FOLDER_ID` (optional; omit to upload to Drive root)

Generate the encryption key with `openssl rand -base64 32` and keep it outside the Drive backup folder.

Deploy the function using the Supabase CLI after linking the correct project. Test it manually with an authenticated POST request carrying the `x-backup-secret` header. Confirm the encrypted `.hmsbackup` file appears in Drive and that the function reports a successful upload. Configure a daily Supabase Cron job only after the manual test succeeds.

Backups are encrypted with AES-256-GCM before upload. Keep the encryption key in a separate secure location. Losing that key makes the backups unrecoverable. This implementation exports application tables, not Supabase Auth credentials or Storage object bytes. Validate a restore procedure in a separate test project before relying on backups for disaster recovery.

## Important feature boundaries

- Joining code creation and join RPCs are included, but brute-force protection should be supplemented with edge/API rate limiting before public production use.
- The join-code plaintext is shown only once after generation; the database stores a SHA-256 hash.
- Meal-off requests create in-app notifications for owners/managers. Browser/mobile push delivery and cutoff-time enforcement still require configuration and implementation.
- Hostel chat uses Supabase Realtime; enable the `hostel_messages` table in Realtime publication and test it with real accounts.
- Meal-off requests are checked against owner-configurable hostel time zone and meal cutoffs; an approved request updates the meal attendance entry. The monthly report page prints through the browser's Print / Save as PDF function. It is a first-pass summary, not the fully branded multi-page statement engine described in the master specification.
- The Operations Hub has role-scoped UI controls, but the existing RLS policies remain the final security boundary. Test each role before launch.
- Google Drive backup code is included but remains unconfigured until secrets, deployment, and scheduling are completed.
- No automated restore workflow, web-push delivery, per-expense custom allocation engine, or complete audit-trigger suite is claimed as complete.
