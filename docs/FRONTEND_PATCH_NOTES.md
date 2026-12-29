# HMS Pro frontend runtime patch

## Changes

- Membership and resident Realtime events refresh the active workspace, Residents data, and Operations Team list.
- The active hostel selection is persisted so a successful join by code switches the new member to the correct hostel workspace.
- Operations now reloads when the parent workspace refresh signal changes.
- Bazar Expenses and Meal Advances are nested under Meals in the sidebar and available as quick actions on the Meals page.
- The Meal Advances page is readable by residents for their own entries; finance roles can create new advances.
- QR image failure messaging no longer tells users to deploy a function that is already deployed.
- Existing Manrope / Plus Jakarta Sans font setup and current visual theme are retained.

## Smart Tools services

The live Supabase project has the required Smart Tools tables and role-scoped policies. `generate-qr`, `ai-assistant`, and `translate` are deployed as authenticated Edge Functions. The translator has a free MyMemory fallback; Google Translation can be enabled with a server-side `GOOGLE_TRANSLATE_API_KEY`. Open-ended AI answers require a server-side `OPENAI_API_KEY`; supported questions about recent meal counts, bazar costs, meal rate, and a simple 30-day run-rate have deterministic local fallbacks.

Due reminder notifications are scheduled by `pg_cron` at 09:00 Asia/Dhaka and appear in the app. Browser push notification delivery is not included.

## Build

Run `npm ci` then `npm run build` locally. The TypeScript project check passed in the patch environment. A Vite production build was not verified there because the cached dependencies lacked the Linux Rollup optional binary.
