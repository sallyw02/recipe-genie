# AGENTS.md

Recipe Genie is a Next.js app, hosted on Vercel with Supabase for Postgres and logins, where each person has a private account for saving recipes, planning meals on a weekly calendar, and turning planned meals into one aisle-grouped shopping list. Ingredient parsing and recipe import are rule-based and English only. The one exception is "Fill in recipe", which sends copied text or a website's recipe to Claude Haiku and gets it back in English (see `docs/adr/0002-ai-recipe-import.md` and `docs/adr/0004-one-fill-in-recipe-flow.md`). `docs/add-recipe-flow.md` maps that flow to the code.

## Standards and decisions

`CODING_STANDARDS.md` holds what code review checks, including the security rules. Read it before writing code or opening a PR.

`docs/glossary.md` names the screens and the things on them. Use those words in issues, PRs and UI text, and add new names there.

When opening a PR, ask me whether the change includes a major decision worth recording as an ADR in `docs/adr/`. Write one only if I say yes.

## Course

This repo is also a class project. At the end of a session, review how I prompted and add an entry to `course/PROMPT_LOG.md` only if it meets the tests in that file, then tell me what you added. Most sessions have no entry. Never edit past entries.

## Architecture

- `src/app/`: App Router pages. Each is a server component that wraps its data-reading part in `<Suspense>` and reads through `src/lib/data.ts`.
- `src/components/`: mostly client components (forms, lists) that call server actions.
- `src/lib/data.ts`: all reads. `src/lib/actions.ts`: all writes, as `"use server"` actions.
- `src/lib/db.ts`: the Postgres connection, through Supabase's transaction pooler. `db/migrations/` holds the schema.
- `src/lib/session.ts`, `src/lib/supabase.ts` and `src/proxy.ts`: login and sessions.
- Pure logic with tests: `ingredients.ts` (parse, convert units, aggregate, aisles), `staples.ts`, `recipe-import.ts` (schema.org JSON-LD), `recipe-text.ts` (pasted captions), `recipe-ai.ts` (the AI import prompt and reply checks), `dates.ts`. The API call itself is in `ai.ts`, which is mocked in tests.
- Main flow: `src/app/shopping/page.tsx` → `getPlannedShopping` in `data.ts` → `aggregateIngredients` in `ingredients.ts`; saving it goes through `createListFromPlan` in `actions.ts`.

## Commands

```bash
npm ci                         # install
npm test                       # vitest, all of src/**/*.test.ts, about 1s
npx vitest run src/lib/dates.test.ts   # one file
npm run lint
npx next typegen               # needed once on a fresh clone, see Guardrails
npm run typecheck
npm run build                  # catches prerender errors that typecheck misses
npm run dev                    # http://localhost:3000, needs .env.local
npm run migrate                # applies new files in db/migrations
npm run seed -- you@example.com   # sample recipes and plan for one account
```

A Husky pre-commit hook runs typegen, lint, typecheck and tests on every commit, so fix what it reports and never commit with `--no-verify`. GitHub Actions (`.github/workflows/checks.yml`) runs the same checks plus `npm run build` on every PR. Run `npm run build` locally only when pages or data reads changed and you want an answer before CI.

## Conventions

- Every exported async read in `data.ts` starts with `await connection()`. A read without it can run at build time and get baked into the prerendered page.
- Form actions in `actions.ts` validate `FormData` with the local `str`/`int`/`oneOf` helpers, write inside `sql.begin` when they touch several rows, and every action ends with `refresh()` or `redirect()`. Nothing uses `revalidatePath`.
- Schema changes go in a new file in `db/migrations`, applied with `npm run migrate`. Never edit one that has been applied.
- Tests sit next to their module (`src/lib/x.test.ts`). Copy `src/lib/staples.test.ts` for pure functions. `src/lib/isolation.test.ts` runs the real reads and writes against an in-memory Postgres.
- Next.js-generated route types are global: use `PageProps<"/route">` and `LayoutProps`, as the existing pages do.

## Guardrails

- Put testable logic in a pure module, not in `db.ts`, `data.ts` or `actions.ts`. Those import `server-only`, which throws in a Vitest file unless it is mocked.
- On a fresh clone `npm run typecheck` fails with "Cannot find name 'PageProps'" until `npx next typegen`, `next dev` or `next build` has generated `.next/types`.
- Local development and the live app share one Supabase project, so `npm run dev`, `npm run migrate` and `npm run seed` all touch live data. Vercel does not run migrations. See `docs/deploy.md`.
- If preview colors do not match `src/app/globals.css` after switching branches, restart `next dev`.
- Only one `next dev` can run per checkout. If startup fails with "Another next dev server is already running", reuse it on port 3000 or stop the PID it prints, rather than starting a second one.
- Stop `next dev` before `npm ci` or `npm install`. A reinstall under a running server leaves a broken Turbopack cache, and every page fails with "Cannot find module 'next/dist/compiled/loader-runner'". A plain restart does not clear it: stop the server, delete `.next/dev`, then start it again.
- Ask before adding any external service, AI model or paid API.
- Never `source`, `cat` or otherwise load `.env.local` through the shell. A line the shell can't parse prints its value in the error, which leaks the key into the transcript. When a script needs those values, run it with `node --env-file=.env.local`.
- Keep the block below. `next dev` re-adds it if removed; commit it with your work.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
