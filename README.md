# Recipe Genie

Save recipes, plan meals on a weekly calendar, and turn a week of meals into one shopping list grouped by aisle that friends can tick off from a share link.

## Running it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is a SQLite file at `data/recipe-genie.db`, created on first start. To load sample recipes and a two-week plan, run `npm run seed` while the app has been started at least once.

## What's here

- Recipes can be typed in, filled from a pasted caption (Instagram, RedNote, PDF text), or imported from recipe websites that publish schema.org recipe data. No AI is used.
- Ingredient lines are parsed into quantity, unit and name, in English and Chinese ("2 1/2 cups flour", "面粉 200g", "鸡蛋2个").
- The shopping page adds up every planned meal in a date range, scales by servings, converts compatible units, and groups by aisle.
- Saved lists have a share link at `/share/<token>`. Friends can only reach it once the app is hosted or on the same network.

## Checks

```bash
npm test
npm run lint
npm run typecheck
```
