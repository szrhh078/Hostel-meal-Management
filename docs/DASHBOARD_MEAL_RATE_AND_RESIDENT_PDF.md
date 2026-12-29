# Dashboard meal rate and resident meal statements

## Included behavior

- The Dashboard calculates the current calendar month's meal rate using food bazar spending divided by all recorded personal meals plus guest-meal quantities.
- Residents can open **Operations → My dashboard**, choose a month, and generate a statement limited to their linked resident profile.
- Owners, managers, and accountants can open **Operations → Reports** and generate a separate statement for each resident.
- Each statement lists every date in the selected month, breakfast/lunch/dinner attendance, personal meal count, guest-meal type/quantity/label when available, daily charge, the monthly meal rate, advances, and remaining balance.

## PDF behavior

The export opens a separate, print-formatted statement window and invokes the browser print dialog. Choose **Save as PDF** as the print destination to save the PDF. This print-based method preserves Bengali names and labels without requiring an external PDF service. It is not a silent, one-click file download; the browser requires the user to choose the Save as PDF destination.

If the statement window does not open, allow pop-ups for the HMS Pro site and retry.

## Source installation

1. Extract this ZIP.
2. Copy the contents of its `hms-pro` folder into the existing HMS Pro Git repository, preserving the repository's `.git` folder and private `.env.local` file.
3. From the repository root, run `npm ci` and `npm run build`.
4. Only after the build succeeds, commit and push the changes, then deploy through the configured hosting pipeline.

Do not upload `.env.local` or any Supabase service-role key to GitHub.

## Verification status

The ZIP is a complete source tree, not a patch-only archive. The relevant source changes and SQL column names were reviewed. A full TypeScript/Vite production build was not completed in the packaging environment because the dependency cache was incomplete. Run the installation and build commands above before deployment. The source package does not itself push to GitHub or deploy to the live site.
