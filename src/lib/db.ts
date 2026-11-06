import "server-only";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
const connectionUrl = url;

// Supabase's transaction pooler can't use prepared statements.
function open() {
  return postgres(connectionUrl, { prepare: false, max: 5 });
}

// Reuse one connection pool across hot reloads in development.
const globalForDb = globalThis as unknown as { recipeGenieSql?: postgres.Sql };
export const sql = globalForDb.recipeGenieSql ?? open();
if (process.env.NODE_ENV !== "production") globalForDb.recipeGenieSql = sql;

export type Transaction = postgres.TransactionSql;
