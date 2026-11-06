# Recipe Genie

Recipe Genie is a personal web app for home cooks, where each person has a private account. Save recipes in one place, plan meals on a weekly calendar, and turn a week of meals into one shopping list grouped by aisle, with the staples you always keep at home folded out of the way.

## Status

Alpha. The app runs on Vercel, with Supabase for the database and logins. Password reset emails do not reach people yet because no email service is connected. See [docs/deploy.md](docs/deploy.md).

## Running it

Copy `.env.example` to `.env.local` and fill in your Supabase values, then run:

```bash
npm install
npm run migrate
npm run dev
```

Open http://localhost:3000 and sign up. To load sample recipes and a two-week plan into your account, run `npm run seed -- you@example.com`.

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
