# HMS Pro Greenery + Blue theme refresh

This refresh keeps the existing application structure and introduces a consistent paired light/dark visual system.

## Design direction

- Brand palette: deep teal, fresh green, and confident blue.
- Light mode: soft mint canvas, white content surfaces, dark evergreen text, and high-contrast secondary copy.
- Dark mode: deep green-blue canvas, elevated teal surfaces, bright readable text, and mint/blue accents.
- Typography: Manrope for interface text, Plus Jakarta Sans for display headings, and Noto Sans Bengali for Bengali UI text.
- Focus states: visible blue focus ring for keyboard users.
- Controls: harmonized borders, backgrounds, hover states, and readable placeholder text.

## Theme behavior

`ThemeProvider` persists the selected `light` or `dark` setting in `localStorage`, applies `data-theme` to the document root, updates the browser `color-scheme`, and updates the browser theme-color meta tag. If local storage is unavailable or contains an invalid value, the app starts in light mode and still remains usable.

## Files changed

- `src/styles.css`: font import cleanup, paired design tokens, and responsive visual overrides.
- `src/theme.tsx`: guarded theme preference loading and browser chrome synchronization.
- `index.html`: matching initial browser theme color.

No database migration or environment variable change is required for this visual refresh.
