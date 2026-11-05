import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { parseIngredientBlock, splitCombined, type ParsedIngredient } from "./ingredients";
import { presetCovers } from "./staples";

const DB_PATH = process.env.RECIPE_GENIE_DB ?? path.join(process.cwd(), "data", "recipe-genie.db");

// Each entry runs once, in order; PRAGMA user_version records how many have run.
const MIGRATIONS: (string | ((db: Database.Database) => void))[] = [
  `
  CREATE TABLE recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    source_type TEXT NOT NULL DEFAULT 'manual',
    source_url TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    cuisine TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '',
    servings INTEGER,
    prep_minutes INTEGER,
    cook_minutes INTEGER,
    instructions TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    favorite INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE recipe_ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    raw TEXT NOT NULL,
    quantity REAL,
    unit TEXT,
    name TEXT NOT NULL,
    note TEXT
  );
  CREATE INDEX recipe_ingredients_recipe ON recipe_ingredients(recipe_id, position);

  CREATE TABLE meal_plan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    slot TEXT NOT NULL,
    recipe_id INTEGER REFERENCES recipes(id) ON DELETE CASCADE,
    custom_title TEXT,
    servings REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX meal_plan_date ON meal_plan(date);

  CREATE TABLE shopping_lists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    share_token TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE shopping_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id INTEGER NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    quantity REAL,
    unit TEXT,
    aisle TEXT NOT NULL,
    sources TEXT NOT NULL DEFAULT '[]',
    checked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX shopping_items_list ON shopping_items(list_id);
  `,
  `
  -- Ingredients always kept at home; they fold out of the way on shopping lists.
  CREATE TABLE staples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    low INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  -- Set when a staple is needed on one particular list anyway.
  ALTER TABLE shopping_items ADD COLUMN keep INTEGER NOT NULL DEFAULT 0;
  `,
  (db) => {
    db.exec(`
      -- Other ingredient names a staple stands in for ("salt" also covers "sea salt").
      CREATE TABLE staple_covers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        staple_id INTEGER NOT NULL REFERENCES staples(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        UNIQUE (staple_id, name)
      );
      -- Set when you already have an item for this one list ("Have it").
      ALTER TABLE shopping_items ADD COLUMN have INTEGER NOT NULL DEFAULT 0;
    `);
    const staples = db.prepare("SELECT id, name FROM staples").all() as { id: number; name: string }[];
    for (const s of staples) addPresetCovers(db, s.id, s.name);
  },
  // Re-read saved recipes so combined lines ("salt and pepper") become separate ingredients.
  (db) => {
    const rows = db
      .prepare("SELECT recipe_id, raw, quantity, name, note FROM recipe_ingredients ORDER BY recipe_id, position")
      .all() as (Pick<ParsedIngredient, "raw" | "quantity" | "name" | "note"> & { recipe_id: number })[];
    const needsSplit = new Set(
      rows.filter((r) => splitCombined({ ...r, unit: null }).length > 1).map((r) => r.recipe_id),
    );
    const insert = db.prepare(
      "INSERT INTO recipe_ingredients (recipe_id, position, raw, quantity, unit, name, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    for (const id of needsSplit) {
      const lines = rows.filter((r) => r.recipe_id === id).map((r) => r.raw);
      db.prepare("DELETE FROM recipe_ingredients WHERE recipe_id = ?").run(id);
      parseIngredientBlock(lines.join("\n")).forEach((p, i) => insert.run(id, i, p.raw, p.quantity, p.unit, p.name, p.note));
    }
  },
  `
  -- Sharing was removed. SQLite can't drop a UNIQUE column, so both tables are rebuilt.
  -- This deletes all saved lists, which was agreed when sharing was removed.
  -- Items go first because dropping a list would otherwise cascade into them.
  DROP TABLE shopping_items;
  DROP TABLE shopping_lists;

  CREATE TABLE shopping_lists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_date TEXT,
    end_date TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE shopping_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    list_id INTEGER NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    quantity REAL,
    unit TEXT,
    aisle TEXT NOT NULL,
    sources TEXT NOT NULL DEFAULT '[]',
    checked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    keep INTEGER NOT NULL DEFAULT 0,
    have INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX shopping_items_list ON shopping_items(list_id);
  `,
];

export function addPresetCovers(db: Database.Database, stapleId: number, name: string) {
  const insert = db.prepare("INSERT OR IGNORE INTO staple_covers (staple_id, name) VALUES (?, ?)");
  for (const cover of presetCovers(name)) insert.run(stapleId, cover);
}

function open(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  return db;
}

// Runs on every module load, so new migrations apply after a hot reload too.
function migrate(db: Database.Database) {
  const version = db.pragma("user_version", { simple: true }) as number;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      const step = MIGRATIONS[v];
      if (typeof step === "string") db.exec(step);
      else step(db);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as unknown as { recipeGenieDb?: Database.Database };
export const db = globalForDb.recipeGenieDb ?? open();
migrate(db);
if (process.env.NODE_ENV !== "production") globalForDb.recipeGenieDb = db;
