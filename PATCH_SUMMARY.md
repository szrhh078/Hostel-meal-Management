# HMS Pro — Operations & Smart Tools runtime repair

This patch complements the live Supabase backend repairs applied to project `jgoshzbxszpslwqbxine`.

## Frontend changes
- Keep the existing Manrope / Plus Jakarta Sans styling.
- Refresh Operations Team and resident screens after membership/resident Realtime changes.
- Persist selected hostel workspace after joining with a code.
- Place Bazar Expenses and Meal Advances under Meals in the sidebar and add quick actions on the Meals page.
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
