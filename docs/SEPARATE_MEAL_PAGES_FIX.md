# HMS Pro — Separate Meal Pages Navigation Fix

This update changes the navigation layout only. It does not remove the daily meal register.

## Navigation after this update

The sidebar displays these as independent top-level pages (not nested under a submenu):

- Meals — daily breakfast/lunch/dinner attendance register, including its existing Add/record workflow.
- Bazar Expenses — independent page for daily itemized bazar expenses.
- Meal Advances — independent page for recording and viewing resident advances.
- Operations — group for guest meals, meal-off requests, hostel chat, cash/living expenses, reports, team, join codes, backups and meal settings.

Bazar Expenses and Meal Advances are no longer tabs inside Operations. Their shortcuts have also been removed from the Daily Meals page. The resident role retains access to the appropriate separate pages, with database permissions controlling what each role can read or change.

## Files changed

- `src/components/Sidebar.tsx`
- `src/pages/Meals.tsx`
- `src/pages/Operations.tsx`
- `src/App.tsx`

## Apply this update

Copy the four changed files into the matching paths in the original Git repository. Do not copy the extracted package into a new repository and do not replace `.git` or `.env.local`.

Then run:

```bash
npm ci
npm run build
```

After a successful build:

```bash
git add src/components/Sidebar.tsx src/pages/Meals.tsx src/pages/Operations.tsx src/App.tsx docs/SEPARATE_MEAL_PAGES_FIX.md
git commit -m "Separate meal pages from Operations navigation"
git push origin main
```
