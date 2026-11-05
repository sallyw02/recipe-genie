# Coding Standards

These standards apply to all code in this repo and are what `/mattpocock-skills:code-review` checks against. The root AGENTS.md explains the code layout and commands.

## General

Keep functions small and focused on one job. Name things after the domain terms in `course/GLOSSARY.md`, so an item on a saved list is a Shopping Item and not a grocery. Prefer clear code over clever code, and add a comment only when the reason behind the code is not obvious.

Don't leave dead code, commented-out blocks or unused imports. Remove debugging output before opening a PR.

## Data and security

Never commit secrets. Keys and database URLs live in `.env.local` and the host's environment settings, never in a tracked file. If the app gains environment variables, a `.env.example` lists them with placeholder values. Server-only keys never reach client code.

Recipe Genie has one user and no accounts, so queries have no ownership scoping. It must not be reachable from the public internet without a login (see `course/docs/adr/0003-single-user-no-sharing.md`). If accounts are ever added, every read and write must be scoped to the signed-in user's ID from the session, with a test proving one user cannot reach another's data.

Validate all user input on the server, even when the form also validates it.

Seed and test data use made-up content and example.com addresses. Any external service, and any AI model or paid API, needs my approval and a new ADR first.

## Testing

New behavior comes with tests. Business rules such as ingredient parsing, unit conversion, aggregation and staple matching get unit tests in a pure module next to the code. Tests must pass before a PR is merged.

## Pull requests

Each PR covers one ticket or one small change. The description says what changed, why, and how it was tested. Each PR is reviewed by `/mattpocock-skills:code-review` before merging.

## Next.js, TypeScript and SQLite

Use TypeScript strict mode, and avoid `any`.

All reads live in `src/lib/data.ts`, and each exported async read starts with `await connection()`. All writes are server actions in `src/lib/actions.ts`. They validate `FormData` with the `str`, `int` and `oneOf` helpers, use `db.transaction` when they touch several rows, and end with `refresh()` or `redirect()`.

Logic that can be tested goes in a pure module, not in `db.ts`, `data.ts` or `actions.ts`.

Change the schema only by adding an entry to the end of `MIGRATIONS` in `src/lib/db.ts`. Never edit or reorder an existing entry. A migration that rebuilds a table must keep existing rows unless I have agreed to lose them, and must drop child tables before their parents so foreign key cascades do not delete rows unexpectedly.

Style with Tailwind classes and the color tokens in `src/app/globals.css`.
