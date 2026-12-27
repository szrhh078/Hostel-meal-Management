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

- Four-digit hostel join-code generation (owner-only UI) and authenticated join-by-code flow.
- Resident personal dashboard, hostel daily bazar visibility, guest-meal recording, meal-off requests, and real-time hostel chat.
- Manager/accountant/owner operational sections for bazar, advances, cash ledger, separate living expenses, monthly meal settlement, and member-role management.
- Monthly meal-rate calculation helpers: eligible food bazar total divided by personal meals plus guest meals.
- Automatic cash-ledger entries for bazar purchases and meal advances, plus a cash balance view.
- Database audit triggers for meal, bazar, finance, and living-expense changes.
- PWA manifest, app icon, and static-asset/offline shell caching.
- Encrypted per-hostel Google Drive backup Edge Function source and setup instructions.

### Important deployment status

The connected Supabase project was found in `INACTIVE` (paused) status during this build. Therefore, the advanced SQL migration was included in the ZIP but **not applied** to the live database. The Edge Function was also not deployed, Google Drive credentials were not configured, and no daily schedule was created.

`npm install` could not complete in the build environment because the package registry request timed out and the dependency cache was empty. TS/TSX syntax transpilation and the meal calculation helper were checked, but a full TypeScript typecheck and production Vite build could not be completed here. Follow `docs/ADVANCED_SETUP.md` before deployment.

The monthly report currently uses browser Print / Save as PDF. Full branded multi-page resident statements, push notification delivery and cutoff enforcement, custom per-resident living-cost allocation, a complete restore workflow, and production rate limiting still require further implementation and testing. Do not treat this package as production-ready until those items and role-by-role RLS tests are completed.
