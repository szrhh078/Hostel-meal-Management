# Daily Meal Bulk Selection

The Daily Meal Register has independent bulk controls above the Lunch and Dinner columns.

- **Select all** under Lunch turns on lunch for every active resident for the selected date.
- **Select all** under Dinner turns on dinner for every active resident for the selected date.
- When every resident already has that meal selected, the corresponding button becomes **Clear all**.
- Each action changes only its own column. Breakfast and the other meal remain unchanged.
- Individual resident toggles remain available, so residents can have any combination of one, two, or three meals.
- The bulk operation saves the rows through one Supabase upsert using the existing unique hostel/resident/date key.
- Future dates remain read-only.
- The selection hint, Lunch/Dinner labels, select/clear labels and saving state support English and Bangla.

No database migration is required. The feature uses the existing `meal_entries` table and the existing daily meal save path.

## Local verification

Run `npm ci` and then `npm run build` in the `hms-pro` directory before deploying.
