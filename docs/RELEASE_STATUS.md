# HMS Pro Smart Suite — Release Status

This package is a source-code upgrade based on the newer HMS Pro Advanced Operations build, with the earlier Manrope / Plus Jakarta Sans typography retained and a Bengali font fallback added.

## Smart Suite modules included

1. Smart Meal Predictor — rolling 30-day attendance and food-cost average projection.
2. Due Reminders — resident-specific reminders plus a server-side daily in-app notification function.
3. Bazar Price Intelligence — unit-price history derived from daily bazar records.
4. Resident Wallet — credit/debit accounting ledger; not stored money or a payment service.
5. QR Meal Attendance — one-time-visible random QR token, hash-only storage, and staff scan RPC.
6. Hostel Marketplace — resident listings and listing status management.
7. Maintenance Requests — resident issue submissions and manager status updates.
8. AI Financial Assistant — server-side explanation using aggregate hostel figures and a question.
9. Emergency Fund — contribution and approval-controlled withdrawal ledger.
10. Multi-Hostel Workspaces — switch active memberships and create additional hostel workspaces.
11. English ↔ বাংলা — persistent language toggle for navigation/shared Smart Tools labels and a general text translator.

No pricing, subscription, paid-tier, payment-gateway, or monetization feature has been added.

## Design

The earlier Manrope / Plus Jakarta Sans typography system is retained. Noto Sans Bengali is used as the Bengali-script font fallback. The UI layout and colour system are not intentionally redesigned as part of this feature addition.

## Database and deployment requirements

The Smart Suite SQL is additive, but it depends on the original HMS Pro schema and the earlier meal-management and advanced-platform migrations. Follow `SMART_FEATURES_SETUP.md` and check migration history in the correct Supabase project before applying anything. Do not reset the database or apply this migration to an empty project by itself.

The SQL and Edge Functions in this ZIP are source files only; they have not been deployed to the live Supabase project by this packaging step.

Required external configuration:

- `translate`: Google Cloud Translation key in Supabase Edge Function secrets.
- `ai-assistant`: OpenAI API key in Supabase Edge Function secrets.
- `generate-qr`: deploy the function; no provider key is required.
- `daily-reminders`: server-side Supabase service-role key plus a strong shared scheduler secret; configure a trusted daily scheduler.
- `daily-backup`: deploy and configure Google Drive OAuth, encryption key, and backup cron secret following `ADVANCED_SETUP.md`.

The AI assistant is sent aggregate meal/bazar totals and the question, not resident names or individual financial rows. Translation text is sent to the configured Google Translation service. Avoid sending passwords, identity documents, or confidential records to the translator.

## Member onboarding repair (December 29, 2026)

- Added a first-screen **Join as member** option for an existing account using email, password and a four-digit joining code.
- Signup can accept an optional joining code; if email confirmation is enabled, the code is redeemed after the user signs in.
- Owner and manager roles can generate invitation codes from Operations → Join code. The UI now matches the database RPC's owner/manager permission.
- Added `supabase/member_onboarding_fix.sql` so join-by-code links a matching pre-created resident profile by exact email instead of creating a duplicate.
- QR token generation now preserves and displays the raw secure token if the image-rendering Edge Function has not yet been deployed. The QR image itself still requires deployment of `generate-qr`.

## Verification performed

- TypeScript project check passed: `node node_modules/typescript/bin/tsc -b --pretty false`.
- TS/TSX syntax parse passed for 31 files, including Supabase Edge Function source.
- A full Vite production build could not be verified in the authoring container because its copied dependency folder lacks Rollup's Linux optional binary. The lockfile contains the Linux optional package; run `npm ci` followed by `npm run build` in a clean Node environment or allow Cloudflare Pages to install from the lockfile.
- No live Supabase migration, Edge Function deployment, scheduled job, Google Drive upload, Google translation request, or OpenAI request was performed.

## Known functional boundaries

- Meal forecasting is a historical average, not a trained machine-learning model.
- Due reminders create in-app notifications only; email, SMS, WhatsApp and native push delivery are not implemented.
- QR camera scanning requires HTTPS and browser `BarcodeDetector` support; token entry or a hardware scanner is the fallback.
- Bazar intelligence only compares prices entered into HMS Pro.
- Wallet and emergency fund are accounting ledgers, not payment services or stored funds.
- Marketplace is a hostel listing board; it does not process transactions, shipping or escrow.
- The language selector localizes navigation and shared Smart Tools labels; the standalone translator handles free-form English ↔ Bangla text. Not every existing legacy-page label has been localized yet.
- Multi-hostel isolation and all role permissions must be validated with separate accounts in the target Supabase project before public use.

## Verification of member-onboarding repair

- TypeScript project check (`node node_modules/typescript/bin/tsc -b --pretty false`) passed after the member invitation UI and QR-token fallback changes.
- Full Vite production bundle was not verified in this authoring runtime because the available copied `node_modules` folder is missing Rollup's `@rollup/rollup-linux-x64-gnu` optional binary. Run `npm ci && npm run build` in the project or let Cloudflare Pages install from the lockfile.
- `member_onboarding_fix.sql` is included but has not been executed against the live Supabase database. Apply only after confirming the earlier schema and advanced migration are present.
