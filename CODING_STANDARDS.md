# Coding Standards

This is the code review checklist. It holds only the rules a reviewer can't work out from the code. AGENTS.md explains the layout and commands.

## Naming

Name things after the domain terms the app already uses, so an item on a saved list is a Shopping Item and not a grocery.

## Data and security

Never commit secrets. Keys and database URLs live in `.env.local` and the host's environment settings, never in a tracked file. New environment variables go in `.env.example` with placeholder values. Server-only keys never reach client code.

Recipe Genie has no accounts yet, so queries have no ownership scoping, and it must not be reachable from the public internet without a login. Once accounts exist, every read and write must be scoped to the signed-in user's ID from the session, with a test proving one user cannot reach another's data.

Validate all user input on the server, even when the form also validates it.

Seed and test data use made-up content and example.com addresses. Any external service, and any AI model or paid API, needs my approval first.

## Reads, writes and tests

All reads live in `src/lib/data.ts`, and each exported async read starts with `await connection()`. All writes are server actions in `src/lib/actions.ts`. They validate `FormData` with the `str`, `int` and `oneOf` helpers, use `sql.begin` when they touch several rows, and end with `refresh()` or `redirect()`.

Logic that can be tested goes in a pure module, not in `db.ts`, `data.ts` or `actions.ts`. Business rules such as ingredient parsing, unit conversion, aggregation and staple matching get unit tests next to the code.

## Database changes

Change the schema only by adding a new file to `db/migrations`. Never edit one that has been applied. A new table needs row level security turned on, so the public API can't reach it. A migration that rebuilds a table must keep existing rows unless I have agreed to lose them.

## Pull requests

Each PR covers one ticket or one small change.
