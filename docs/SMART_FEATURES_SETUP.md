# HMS Pro Smart Features — deployment notes

## Live database status and migration safety

The following live migrations were applied directly to Supabase project `jgoshzbxszpslwqbxine` on 29 December 2026: join-code generation and redemption repair, Operations schema repair, Smart Tools schema repair, Realtime membership publication, pg_cron enablement, daily due-reminder notifications, and the emergency-fund resident relationship. Do not rerun the historical `advanced_platform_migration.sql`, `member_onboarding_fix.sql`, or `smart_features_migration.sql` blindly against this live project. Inspect `supabase_migrations.schema_migrations` before applying further changes. The migrations were additive and did not reset hostel records.

For a different Supabase project, verify the existing core schema and policies first, then port the additive migrations from the current source/release notes, checking each object and policy before applying it. Never reset or recreate the database.

## Edge Function configuration

Set secrets in Supabase Edge Function settings or with the Supabase CLI:

| Secret | Used by | Purpose |
|---|---|---|
| `GOOGLE_TRANSLATE_API_KEY` | `translate` | Google Cloud Translation API v2 key |
| `OPENAI_API_KEY` | `ai-assistant` | Server-side AI explanation of aggregate hostel metrics |
| `OPENAI_MODEL` | `ai-assistant` | Optional model override; default is `gpt-4o-mini` |

Deploy:

```bash
supabase functions deploy translate
supabase functions deploy ai-assistant
supabase functions deploy generate-qr
```

Do not place any of these values in `.env.local`, frontend environment variables, GitHub source, or a Vite build artifact. The service-role key bypasses RLS and must remain server-side.

## Daily reminders schedule

The current live project uses a PostgreSQL `pg_cron` job, not a `daily-reminders` Edge Function. The active job is named `hms-due-reminders-daily`, scheduled for `0 3 * * *` UTC (09:00 Asia/Dhaka). It calls `private.emit_due_reminder_notifications()`, which writes in-app notifications for due reminders belonging to residents linked to an auth user and stamps `notified_at`. This is in-app notification delivery only; no email, SMS or browser push is sent. Confirm the job and its run history in `cron.job` and `cron.job_run_details` if investigating delivery.

The cron job and function are installed in the live project. Do not create a second reminder scheduler unless replacing this one deliberately.

## QR attendance

The database stores only SHA-256 hashes of QR tokens. The raw token is returned once by `create_resident_qr_token`; the `generate-qr` function produces its QR image. A new token revokes the previous token for that resident and has a one-year expiry. Staff must be an active owner, manager or accountant to call `record_meal_qr_attendance`. The RPC updates the appropriate breakfast/lunch/dinner flag in `meal_entries` and writes an audit scan record.

Camera scanning depends on `BarcodeDetector`, which is not uniformly available in all browsers. On unsupported devices use a hardware scanner that types the QR contents into the scan field. Serve the app over HTTPS to request camera access.

## Role/RLS validation checklist

- Resident A cannot read resident B's due reminders, wallet entries or maintenance requests.
- Resident cannot insert or approve emergency fund withdrawals.
- Accountant can add emergency-fund entries but cannot approve/reject a withdrawal.
- Only owner/manager can approve or reject emergency-fund withdrawals and update maintenance status.
- A resident can create a marketplace listing only for their own resident row.
- Member of Hostel A cannot query Hostel B rows without an active membership there.
- A resident cannot generate a QR token for another resident.
- A resident cannot call the QR attendance RPC to self-record; only authorized staff roles can scan.
- QR tokens are stored as hashes and are never returned by normal table queries.
- Translation and AI API keys are stored only as Edge Function secrets.

## Known boundaries

The meal predictor uses a rolling 30-day average; it is not a statistical/ML demand model. The encrypted Drive backup function now includes the Smart Suite ledgers, QR-token hashes, marketplace and maintenance records, audit logs, and backup history in addition to the earlier operations tables. Bazar price intelligence only compares prices entered into HMS Pro. Wallet and emergency-fund screens are ledgers, not payment services. Marketplace is a listing board, not a transaction/escrow service. Due reminders create in-app notifications only; email/SMS/push delivery requires a separate provider integration.


## Member invitation and first-login flow

The sign-in screen now has a dedicated **Join as member** option. An existing user enters their email, password and the four-digit code. A new user can create an account and optionally enter the code during signup. If email confirmation is enabled, the code is held in the current browser session and redeemed after the user confirms and signs in.

Owners and managers can generate four-digit joining codes from Operations → Join code. The code is shown once; copy it and share it with the intended members. Managers are permitted by both the UI and the database RPC. The join flow links a previously-created resident row to the account when its email matches exactly, avoiding a duplicate profile. Ambiguous duplicate email profiles must be corrected by the owner before the account can join.

If code generation or joining reports that an RPC does not exist, confirm the target Supabase project is active and apply `advanced_platform_migration.sql`, followed by `member_onboarding_fix.sql`. Do not apply either migration blindly to a database with an unknown migration history.

## QR generation fallback

Generating a resident QR token and rendering its image are separate steps. The `generate-qr` Edge Function is deployed in the current live project. If the image request fails, the app keeps the generated token visible and copyable. If the token RPC itself fails, verify that the selected resident is active and that the caller is an owner/manager or the matching resident account.


## Runtime repair notes (29 December 2026)

The live Supabase project has been repaired with additive migrations for Operations and Smart Tools. Authenticated Edge Functions `generate-qr`, `ai-assistant`, and `translate` are deployed. The translator uses the MyMemory free fallback when `GOOGLE_TRANSLATE_API_KEY` is not configured; the AI assistant requires `OPENAI_API_KEY` for open-ended AI, while supported meal/bazar questions also have local calculation fallbacks. A `pg_cron` job named `hms-due-reminders-daily` runs daily at 09:00 Asia/Dhaka and writes in-app notifications. It does not send browser push notifications.

Membership and resident changes are included in `supabase_realtime`; the frontend reloads workspace, resident, and Operations Team data after those changes. Bazar Expenses and Meal Advances are available beneath Meals in the sidebar and as quick actions on the Meals page.
