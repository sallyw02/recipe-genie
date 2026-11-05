# Recipe Genie

Recipe Genie is a personal web app for one home cook. Save recipes in one place, plan meals on a weekly calendar, and turn a week of meals into one shopping list grouped by aisle, with the staples you always keep at home folded out of the way.

## Status

Alpha. Recipes, the meal planner, shopping lists and staples work locally. Hosting is not decided yet, so the app and its database run on one machine.

## Running it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is a SQLite file at `data/recipe-genie.db`, created on first start. To load sample recipes and a two-week plan, run `npm run seed` while the app has been started at least once.

## What's here

- Recipes can be typed in, filled from a pasted caption (Instagram, RedNote, PDF text), or imported from recipe websites that publish schema.org recipe data. No AI is used.
- Ingredient lines are parsed into quantity, unit and name. The parser reads English and Chinese, though the app's own content is English only.
- The shopping page adds up every planned meal in a date range, scales by servings, converts compatible units, and groups by aisle.
- Staples on the Profile page fold into a "Probably have already" section on every list.

## Checks

```bash
npm test
npm run lint
npm run typecheck
```
