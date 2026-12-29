# HMS Pro — Operations & Smart Tools runtime repair

This patch complements the live Supabase backend repairs applied to project `jgoshzbxszpslwqbxine`.

## Frontend changes
- Keep the existing Manrope / Plus Jakarta Sans styling.
- Refresh Operations Team and resident screens after membership/resident Realtime changes.
- Persist selected hostel workspace after joining with a code.
- Keep Meals, Bazar Expenses, and Meal Advances as separate top-level navigation pages. Remove Bazar Expenses and Meal Advances from the Operations hub and remove their quick-action buttons from the Daily Meals page.
- Show residents their own advance history; finance roles can record advances.
- Improve QR image fallback messaging because the authenticated QR Edge Function is already deployed.
- Reload the predictor metrics when the AI Assistant tab is selected or the active hostel changes.

## Backend state
See `docs/LIVE_DATABASE_MIGRATIONS.md`. The Supabase schema, member joining RPCs, Smart Tools tables, Realtime membership publication and daily due-reminder Cron job have been installed and verified in the connected live project.

## Build verification
The TypeScript project check passed with `node node_modules/typescript/bin/tsc -b --pretty`. A full Vite build could not be verified in the authoring environment because the cached `node_modules` lacked Rollup's Linux optional binary. Run `npm ci && npm run build` on the target machine before pushing to Cloudflare Pages.

## Install
Copy this project's source files over your working HMS Pro repository. Keep its `.git` directory and its private `.env.local` file (but do not include or commit `.env.local` in releases). Then run:

```bash
npm ci
npm run build
```

After the build succeeds, commit and push the changed source to your own GitHub repository. The frontend source patch is not pushed automatically by this package.

## Dashboard meal rate and resident PDF statements
- The main Dashboard now calculates the current month's meal rate from recorded food bazar spending divided by resident meal attendance plus guest meals. It refreshes when the workspace refresh signal changes.
- A resident can open **Operations → My dashboard**, choose a month, and select **Download PDF**. The report is limited to that resident and lists every date in the selected month, breakfast/lunch/dinner attendance, personal meal count, guest meal type/quantity/label (when recorded), daily charge, monthly meal rate, advance payments and remaining balance.
- Owners, managers and accountants can open **Operations → Reports** and download a separate PDF statement from each resident's row. Each export filters the month's personal meals, guest meals and advances to the selected resident.
- PDF creation uses a clean browser print view; select **Save as PDF** in the browser print destination. Allow pop-ups for HMS Pro. No extra paid PDF service or package is required.

## Latest verification note
- Resident statement helper passed a TypeScript strict check and a sample-output test confirming dates, guest labels, guest quantities, monthly headings and the print/save action.
- Updated TSX files passed TypeScript transpilation/syntax checks. A complete `npm run build` could not be completed here because `npm ci` did not finish and the cached `node_modules` directory is incomplete. Run `npm ci && npm run build` on the local project before deploying.
