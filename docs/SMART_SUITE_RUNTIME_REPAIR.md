# HMS Pro Smart Suite runtime repair

## Live Supabase changes

The Supabase project received additive migrations for the operations and Smart Tools data tables. The following APIs and tables were verified in the live schema: due reminders, bazar price history, resident wallet, resident QR tokens/scans, marketplace, maintenance, emergency fund, hostel messages, guest meals, cash ledger, living expenses, audit logs, backup runs, member join codes, and the related RPCs.

The `generate-qr`, `ai-assistant`, and `translate` Edge Functions are deployed. The QR image function does not need a third-party API key.

## Optional provider secrets

Set these in Supabase Dashboard → Edge Functions → Secrets to enable the external services:

- `OPENAI_API_KEY` for open-ended AI Assistant answers. Without it, the UI supplies local calculations for meal totals, food costs, per-meal rate and a simple 30-day run-rate projection.
- `GOOGLE_TRANSLATE_API_KEY` for Google Cloud Translation. Without it, the deployed translator uses the MyMemory free fallback, which has a limited anonymous daily allowance; long text is sent in safe short chunks. Text is sent to the selected translation provider.

Never put either key in a Vite `VITE_` environment variable or browser source.

## Due reminders

The live database has an active `pg_cron` job named `hms-due-reminders-daily`. It runs at 03:00 UTC (09:00 Asia/Dhaka), creates in-app notifications for linked residents whose open reminders are due, and marks each reminder as notified. These are in-app notifications only; browser push delivery is not enabled.

## Member display and workspace switching

Joining through a valid code creates an active membership and links an existing resident profile by exact email where possible; otherwise it creates a linked resident profile. The app now persists the selected workspace and subscribes to realtime changes for membership and resident records. Operations also reloads its Team data when the app receives a membership/resident refresh. A successful join should create an active resident membership and link an existing unlinked profile by exact email when there is exactly one; otherwise a new linked profile is created. Check Team (owner) and Residents after joining. If the member does not appear, use the global Refresh control once and inspect the visible error banner.

## Meals shortcuts

Meals, Bazar Expenses, and Meal Advances are separate top-level navigation pages. Bazar Expenses and Meal Advances do not appear as tabs inside Operations. The Daily Meals register remains its own page. Residents can view their own advance history; finance roles can record advances.

## Smart Tools notes

- `generate-qr`, `ai-assistant`, and `translate` are deployed as authenticated Edge Functions.
- QR tokens are generated and stored as hashes; the QR image function turns the raw token into a scannable image. A resident must show the token to authorized staff; residents cannot mark themselves present.
- The Meal Predictor is a transparent 30-day run-rate calculation, not a trained machine-learning model.
- The AI assistant has deterministic local answers for supported meal and bazar questions. Open-ended AI responses require `OPENAI_API_KEY` in Supabase Edge Function secrets.
- Daily reminders are scheduled in the database; notifications are displayed in-app. No browser push subscription/delivery is included.

## Local verification

Run `npm ci` and `npm run build` in the project directory before pushing to Cloudflare Pages. A successful database migration does not by itself publish the frontend; commit and push this source patch separately.
