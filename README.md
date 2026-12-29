# HMS Pro — Hostel Management System

A responsive React + TypeScript + Vite application backed by Supabase Auth and PostgreSQL.

## Included in this release

- Email/password signup and login with persistent sessions.
- Google OAuth sign-in initiation (requires provider credentials in Supabase/Google Cloud).
- First-run hostel onboarding; creator is assigned Owner through the secure `create_hostel` RPC.
- Multi-tenant hostel membership lookup and database row-level security.
- Profile page with editable display name and account email.
- Persistent light/dark theme preference.
- Residents: live list, search, add, edit, delete, room assignment and full-room validation.
- Rooms: live occupancy, create, edit, delete and capacity constraints in the UI.
- Meals: daily per-resident breakfast/lunch/dinner register saved with one record per resident/date.
- Finance: income/expense ledger with create, edit, delete and live totals.
- Inventory: item register with quantity, unit, reorder threshold, create, edit and delete.
- Overview uses live resident, room and transaction data; empty states are shown instead of fake demo figures.
- Responsive desktop/mobile navigation, keyboard focus states, polished typography and form feedback.

## Requirements

- Node.js 20 or later recommended
- npm
- Supabase project with the HMS Pro schema/migrations deployed

## Local setup

```bash
npm install
```

Copy `.env.example` to `.env.local` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

Never put a Supabase secret/service-role key in a browser app.

Start development:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

## Google OAuth setup (required to activate the Google button)

1. Open Google Cloud Console and create an OAuth client ID for a Web application.
2. In Supabase Dashboard → Authentication → Providers → Google, enable Google and enter the Google Client ID and Client Secret.
3. Copy the Supabase callback URL displayed on the Google provider settings screen into Google's Authorized redirect URIs.
4. In Supabase Authentication → URL Configuration, set the Site URL and add `http://localhost:5173` plus your deployed application URL to Additional Redirect URLs.
5. Save and test in a private browser window.

The app calls `supabase.auth.signInWithOAuth({ provider: 'google' })`. OAuth will not complete until the provider credentials and redirect URLs are configured in Supabase.

## Database changes made for this release

- `inventory_items` table with RLS enabled and four member/manager policies.
- Unique index for one meal record per hostel/resident/date.
- Unique case-insensitive room code per hostel.

The initial schema includes `hostels`, `hostel_members`, `rooms`, `residents`, `meal_entries`, and `transactions`, with role-based RLS. Do not run obsolete draft SQL from older ZIPs against the live project.

## Verification and production notes

The TypeScript/TSX source was syntax-transpiled successfully. A full `npm run build` could not be completed in the authoring environment because dependency installation timed out; run it locally after `npm install` and share any error output for correction.

Before public launch, test signup/login/OAuth, password recovery, multi-user hostel isolation, resident/room capacity edge cases, and database permissions with separate test accounts. Supabase's security advisor currently flags the intentionally callable `create_hostel` SECURITY DEFINER RPC and recommends enabling leaked-password protection. The RPC is required for atomic first-hostel creation; leaked-password protection can be enabled in Supabase Auth settings.

Features not included yet: invitation links/member administration, profile photo upload, meal history and monthly meal-rate calculation, exports, audit log, and full automated end-to-end test suite.

## Recent updates
- Added a contrast-focused Manrope / Plus Jakarta Sans typography system for light and dark themes.
- Added a Forgot password email flow using Supabase Auth `resetPasswordForEmail`.
- Added database migration `supabase/meal_management_migration.sql` for daily bazar purchases and resident meal advance payments. The migration has already been applied to the connected Supabase project.

Meal costing rule: for a selected billing period, meal rate = eligible daily-bazar food cost / total meals served (breakfast + lunch + dinner). Resident meal charge = resident meals consumed × meal rate. Advance payments are credited against that charge. Living/rent/utility costs must remain separate from food/bazar expenses and must not be included in the meal-rate numerator. The daily bazar and advance tables are backend foundations; their full user-interface workflow and period close/settlement still require implementation and testing.


### Meal date selector update
The meal register supports selecting previous dates and navigating day-by-day. Meal history is loaded for the active hostel so older dates can be viewed. Future dates are view-only. Date defaults use the browser's local calendar date to avoid UTC date shifts.

## Advanced HMS Pro build (December 2026)

This source package adds an Advanced Operations Hub with:

- Four-digit hostel join-code generation for owners/managers and a first-login Join as member flow; optional signup-code redemption supports email-confirmation mode.
- Resident personal dashboard, hostel daily bazar visibility, guest-meal recording, meal-off requests, and real-time hostel chat.
- Manager/accountant/owner operational sections for bazar, advances, cash ledger, separate living expenses, monthly meal settlement, and member-role management.
- Monthly meal-rate calculation helpers: eligible food bazar total divided by personal meals plus guest meals.
- Automatic cash-ledger entries for bazar purchases and meal advances, plus a cash balance view.
- Database audit triggers for meal, bazar, finance, and living-expense changes.
- PWA manifest, app icon, and static-asset/offline shell caching.
- Encrypted per-hostel Google Drive backup Edge Function source and setup instructions.

### Important deployment status

Historical note: the project was paused when the first Advanced Operations package was assembled. On 29 December 2026, the Supabase project was confirmed active and additive runtime repair migrations were applied directly. Live join-code, Operations, Smart Tools, Realtime membership, and daily due-notification database objects are now installed. The authenticated `generate-qr`, `ai-assistant`, and `translate` Edge Functions are deployed. The encrypted Google Drive backup function is still source-only and has not been deployed or scheduled.

The current Smart Suite source passes the TypeScript project check (`node node_modules/typescript/bin/tsc -b --pretty`). A full Vite production build could not be verified in the authoring container because its copied dependency folder lacks Rollup's Linux optional binary. Run `npm ci && npm run build` locally or let Cloudflare Pages install from the lockfile before deployment.

The monthly report currently uses browser Print / Save as PDF. Full branded multi-page resident statements, push notification delivery and cutoff enforcement, custom per-resident living-cost allocation, a complete restore workflow, and production rate limiting still require further implementation and testing. Do not treat this package as production-ready until those items and role-by-role RLS tests are completed.

## Smart Suite additions (December 2026)

The Smart Tools area adds the following hostel-scoped workflows. The Smart Tools tables and helper RPCs were installed through additive live migrations. The three authenticated Edge Functions are deployed. Current feature boundaries:

- **Meal Predictor:** 30-day average meal attendance and food-bazar cost projection, calculated from existing daily records.
- **Due Reminders:** Resident-specific payment reminders and a scheduled server-side notification function.
- **Bazar Price Intelligence:** Item/unit price history recorded automatically from daily bazar purchases.
- **Resident Wallet:** A resident-scoped accounting ledger for credits and debits. This is not stored money, a bank account, or payment processing.
- **QR Meal Attendance:** Random resident QR tokens stored as hashes, QR rendering through a server-side function, and staff-only attendance scanning into `meal_entries`.
- **Hostel Marketplace:** Internal listing and status management for resident items.
- **Maintenance Requests:** Resident issue submission and manager status tracking.
- **AI Financial Assistant:** Sends only aggregate financial/meal metrics and the user's question to the configured server-side AI provider.
- **Emergency Fund:** Separate contribution/withdrawal ledger; withdrawals remain pending until an owner or manager approves them.
- **Multi-Hostel Workspaces:** Switch between active memberships and create another separate hostel workspace using the existing secure `create_hostel` RPC.
- **English ↔ বাংলা:** Persistent application language toggle for shared navigation/Smart Tools labels, plus a general text translator.

### Repair member invitation and resident account linking

After confirming `advanced_platform_migration.sql` is applied, apply `supabase/member_onboarding_fix.sql`. It replaces the join RPC so an existing resident profile with the exact same email is linked to the new member account instead of creating a duplicate.

### Apply the Smart Features database migration

Only after the existing base, meal-management and advanced platform migrations are confirmed in the live database:

1. Review `supabase/smart_features_migration.sql`.
2. Apply it once through a versioned Supabase migration.
3. Test with separate owner, manager, accountant and resident accounts.
4. Verify residents can see only their own reminders/wallet/maintenance items and cannot approve emergency-fund withdrawals or scan meal QR codes.

Do not apply this migration to an empty database without first applying the project's original schema and required earlier migrations. Do not reset the database.

### Deploy the new Edge Functions

Deploy these functions from the linked Supabase project:

- `translate` — requires `GOOGLE_TRANSLATE_API_KEY`.
- `ai-assistant` — requires `OPENAI_API_KEY`; optionally set `OPENAI_MODEL`.
- `generate-qr` — renders QR code images server-side; it does not require an API key.
- `daily-reminders` — requires `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `DAILY_REMINDERS_SECRET`.

All provider secrets must be stored as Supabase Edge Function secrets. Never put Google, OpenAI, service-role, or cron secrets in `VITE_` variables or browser code.

`daily-reminders` has JWT verification disabled in `supabase/config.toml` because it is intended for a trusted scheduler. Protect every scheduled request with the `x-reminders-secret` header. Schedule it once daily and check function logs plus the `app_notifications` table after the first run.

### Translation and AI privacy

The translator sends the entered text to Google Cloud Translation through the server-side function. Do not translate passwords, private identity data, or confidential records. The AI assistant is sent aggregate meal/bazar totals rather than resident names or full individual ledgers. Review the provider terms and configure your own API account before enabling either function.

### Operational boundaries

- Due reminder records are shown in the resident's HMS Pro account. Automated in-app notifications require deploying and scheduling `daily-reminders`; email, SMS, WhatsApp and native push delivery are not included.
- QR scanning requires HTTPS, a camera permission, and browser support for `BarcodeDetector`; a USB QR scanner or pasted scanner output is the fallback. Only owner/manager/accountant roles can record attendance scans. QR tokens can be revoked by generating a replacement and expire after one year.
- The meal predictor is a simple historical average, not a trained forecasting model. Accuracy depends on complete and consistent attendance and bazar records.
- Bazar intelligence compares recorded unit prices; it is not connected to external shops or live market feeds.
- Marketplace is a hostel-only listing board. It does not handle payment, shipping, escrow or buyer protection.
- Resident Wallet and Emergency Fund are bookkeeping ledgers only; they do not hold, transfer or process money.
- Multi-hostel switching works for hostels in which the signed-in account has an active membership. Each workspace is isolated through Supabase RLS.
- The language selector translates shared navigation and Smart Tools labels. The translator handles free text through the configured Google Cloud Translation API; complete localization of every legacy form and report label remains a separate localization pass.

### Build verification

Run `npm ci` followed by `npm run build` in the project root. The React/TypeScript application passed `tsc -b` during preparation. A full Vite bundle could not be verified in this environment because the locally available dependency folder lacked the Linux Rollup optional binary. Re-run the build in your Cloudflare build environment before deployment.

## Daily meal bulk selection

The Daily Meal Register includes separate **Select all / Clear all** controls above Lunch and Dinner. Selecting one meal for everyone does not change Breakfast or the other meal column. Individual meal choices remain available for each resident. The bulk save uses the existing `meal_entries` table; no SQL migration is required. See `docs/DAILY_MEAL_SELECTION.md`.
