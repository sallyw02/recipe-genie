# Next.js with a local SQLite database

Recipe Genie is a single Next.js 16 app in TypeScript that stores everything in one SQLite file on my laptop, read and written through better-sqlite3. One codebase covers pages, data access and tests, nothing costs money, and there is no account or network setup, which suited building the first version in a few days with an agent writing most of the code. The tradeoff is that the app only runs while my laptop runs `next dev`, so I cannot use it from my phone or from the store. This ADR will be superseded when the backend is decided and the database and server move off my machine.

## Considered Options

Hosting from day one was offered at the start and set aside so the features could be built first. Two hosting routes came up afterwards. Vercel with Turso is free but means rewriting the data layer for Turso's async client. Railway, Fly.io or Render with a persistent disk costs about $5 a month and keeps SQLite as it is. Neither has been chosen yet.
