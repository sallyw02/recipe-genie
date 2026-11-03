"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { CATEGORIES, guessSourceType, MEAL_SLOTS, SOURCE_TYPES } from "./constants";
import { plannedInputsForActions } from "./data";
import { addDays, formatRange, isISODate } from "./dates";
import { addPresetCovers, db } from "./db";
import {
  aggregateIngredients,
  type AggregateInput,
  classifyAisle,
  normalizeName,
  parseIngredientBlock,
  parseIngredientLine,
} from "./ingredients";
import { extractRecipeFromHtml, fetchRecipePage, type RecipeDraft } from "./recipe-import";
import { parseStapleNames } from "./staples";

export interface FormState {
  error?: string;
}

function str(fd: FormData, key: string, max = 20000): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function int(fd: FormData, key: string): number | null {
  const n = parseInt(str(fd, key), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function oneOf<T extends string>(value: string, options: readonly { value: T }[], fallback: T | ""): T | "" {
  return options.some((o) => o.value === value) ? (value as T) : fallback;
}

function normalizeTags(raw: string): string {
  return [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].join(", ");
}

function writeIngredients(recipeId: number, text: string) {
  db.prepare("DELETE FROM recipe_ingredients WHERE recipe_id = ?").run(recipeId);
  const insert = db.prepare(
    "INSERT INTO recipe_ingredients (recipe_id, position, raw, quantity, unit, name, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  parseIngredientBlock(text).forEach((p, i) => insert.run(recipeId, i, p.raw, p.quantity, p.unit, p.name, p.note));
}

// ---------- Recipes ----------

export async function saveRecipe(_prev: FormState, fd: FormData): Promise<FormState> {
  const id = int(fd, "id");
  const title = str(fd, "title", 200);
  if (!title) return { error: "Give the recipe a title." };

  const sourceUrl = str(fd, "source_url", 2000);
  const values = {
    title,
    description: str(fd, "description"),
    source_type: oneOf(str(fd, "source_type"), SOURCE_TYPES, sourceUrl ? guessSourceType(sourceUrl) : "manual"),
    source_url: sourceUrl,
    image_url: str(fd, "image_url", 2000),
    cuisine: str(fd, "cuisine", 60),
    category: oneOf(str(fd, "category"), CATEGORIES, ""),
    tags: normalizeTags(str(fd, "tags", 500)),
    servings: int(fd, "servings"),
    prep_minutes: int(fd, "prep_minutes"),
    cook_minutes: int(fd, "cook_minutes"),
    instructions: str(fd, "instructions"),
    notes: str(fd, "notes"),
  };

  const recipeId = db.transaction(() => {
    let rid = id;
    if (rid) {
      const res = db
        .prepare(
          `UPDATE recipes SET title=@title, description=@description, source_type=@source_type, source_url=@source_url,
             image_url=@image_url, cuisine=@cuisine, category=@category, tags=@tags, servings=@servings,
             prep_minutes=@prep_minutes, cook_minutes=@cook_minutes, instructions=@instructions, notes=@notes,
             updated_at=datetime('now')
           WHERE id=@id`,
        )
        .run({ ...values, id: rid });
      if (res.changes === 0) return null;
    } else {
      rid = Number(
        db
          .prepare(
            `INSERT INTO recipes (title, description, source_type, source_url, image_url, cuisine, category, tags,
               servings, prep_minutes, cook_minutes, instructions, notes)
             VALUES (@title, @description, @source_type, @source_url, @image_url, @cuisine, @category, @tags,
               @servings, @prep_minutes, @cook_minutes, @instructions, @notes)`,
          )
          .run(values).lastInsertRowid,
      );
    }
    writeIngredients(rid, str(fd, "ingredients"));
    return rid;
  })();

  if (!recipeId) return { error: "That recipe no longer exists." };
  redirect(`/recipes/${recipeId}`);
}

function insertDraft(draft: RecipeDraft, url: string): number {
  return db.transaction(() => {
    const rid = Number(
      db
        .prepare(
          `INSERT INTO recipes (title, description, source_type, source_url, image_url, cuisine, category, tags,
             servings, prep_minutes, cook_minutes, instructions)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          draft.title || "Imported recipe",
          draft.description,
          guessSourceType(url),
          url,
          draft.imageUrl,
          draft.cuisine,
          draft.category,
          draft.tags.join(", "),
          draft.servings,
          draft.prepMinutes,
          draft.cookMinutes,
          draft.instructions.join("\n"),
        ).lastInsertRowid,
    );
    writeIngredients(rid, draft.ingredients.join("\n"));
    return rid;
  })();
}

export async function importRecipeFromUrl(_prev: FormState, fd: FormData): Promise<FormState> {
  const url = str(fd, "url", 2000);
  try {
    new URL(url);
  } catch {
    return { error: "Paste a full link, starting with https://" };
  }

  let html: string;
  try {
    html = await fetchRecipePage(url);
  } catch (e) {
    const source = guessSourceType(url);
    if (source === "instagram" || source === "rednote") {
      return { error: "That site blocks automatic imports. Use “Add manually” and paste the caption into the quick-fill box." };
    }
    return { error: `Couldn't load that page: ${e instanceof Error ? e.message : "unknown error"}` };
  }

  const { draft, method } = extractRecipeFromHtml(html);
  if (method === "none" && !draft.title) {
    return { error: "No recipe found on that page. Try “Add manually” and paste the text instead." };
  }
  const id = insertDraft(draft, url);
  redirect(method === "structured" ? `/recipes/${id}?imported=1` : `/recipes/${id}/edit?imported=partial`);
}

export async function deleteRecipe(fd: FormData) {
  const id = int(fd, "id");
  if (id) db.prepare("DELETE FROM recipes WHERE id = ?").run(id);
  redirect("/recipes");
}

export async function toggleFavorite(fd: FormData) {
  const id = int(fd, "id");
  if (id) db.prepare("UPDATE recipes SET favorite = 1 - favorite WHERE id = ?").run(id);
  refresh();
}

// ---------- Meal plan ----------

export async function addMeal(_prev: FormState, fd: FormData): Promise<FormState> {
  const date = str(fd, "date");
  const slot = oneOf(str(fd, "slot"), MEAL_SLOTS, "");
  const recipeId = int(fd, "recipe_id");
  const customTitle = str(fd, "custom_title", 200);
  const servings = int(fd, "servings");
  if (!isISODate(date)) return { error: "Pick a date." };
  if (!slot) return { error: "Pick a meal." };
  if (!recipeId && !customTitle) return { error: "Choose a recipe or type what you're having." };
  if (recipeId && !db.prepare("SELECT 1 FROM recipes WHERE id = ?").get(recipeId)) return { error: "Recipe not found." };

  db.prepare("INSERT INTO meal_plan (date, slot, recipe_id, custom_title, servings) VALUES (?, ?, ?, ?, ?)").run(
    date,
    slot,
    recipeId,
    recipeId ? null : customTitle,
    servings,
  );
  refresh();
  return {};
}

export async function removeMeal(fd: FormData) {
  const id = int(fd, "id");
  if (id) db.prepare("DELETE FROM meal_plan WHERE id = ?").run(id);
  refresh();
}

export async function copyWeek(fd: FormData) {
  const from = str(fd, "from");
  const to = str(fd, "to");
  if (!isISODate(from) || !isISODate(to)) return;
  const meals = db
    .prepare("SELECT date, slot, recipe_id, custom_title, servings FROM meal_plan WHERE date BETWEEN ? AND ?")
    .all(from, addDays(from, 6)) as { date: string; slot: string; recipe_id: number | null; custom_title: string | null; servings: number | null }[];
  const offset = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  const insert = db.prepare("INSERT INTO meal_plan (date, slot, recipe_id, custom_title, servings) VALUES (?, ?, ?, ?, ?)");
  db.transaction(() => meals.forEach((m) => insert.run(addDays(m.date, offset), m.slot, m.recipe_id, m.custom_title, m.servings)))();
  refresh();
}

// ---------- Shopping lists ----------

function newToken(): string {
  return randomBytes(12).toString("base64url");
}

function insertItems(listId: number, inputs: AggregateInput[]) {
  const insert = db.prepare(
    "INSERT INTO shopping_items (list_id, name, quantity, unit, aisle, sources) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const item of aggregateIngredients(inputs)) {
    insert.run(listId, item.name, item.quantity, item.unit, item.aisle, JSON.stringify(item.sources));
  }
}

// Re-aggregates the list's unchecked items with new ones, so "2 eggs" + "3 eggs" becomes "5 eggs".
// Checked items are already bought and stay untouched.
function mergeIntoList(listId: number, inputs: AggregateInput[]) {
  db.transaction(() => {
    const existing = db
      .prepare("SELECT name, quantity, unit, sources FROM shopping_items WHERE list_id = ? AND checked = 0")
      .all(listId) as { name: string; quantity: number | null; unit: string | null; sources: string }[];
    db.prepare("DELETE FROM shopping_items WHERE list_id = ? AND checked = 0").run(listId);
    insertItems(listId, [
      ...existing.map((e) => ({ name: e.name, quantity: e.quantity, unit: e.unit, sources: JSON.parse(e.sources) as string[] })),
      ...inputs,
    ]);
  })();
}

export async function createListFromPlan(fd: FormData) {
  const start = str(fd, "start");
  const end = str(fd, "end");
  if (!isISODate(start) || !isISODate(end) || end < start) return;
  const name = str(fd, "name", 120) || `Groceries ${formatRange(start, end)}`;
  const listId = db.transaction(() => {
    const id = Number(
      db
        .prepare("INSERT INTO shopping_lists (name, start_date, end_date, share_token) VALUES (?, ?, ?, ?)")
        .run(name, start, end, newToken()).lastInsertRowid,
    );
    insertItems(id, plannedInputsForActions(start, end));
    // Items you said you already have ("Have it") start folded away on this list.
    const have = fd.getAll("have").filter((v): v is string => typeof v === "string").slice(0, 500);
    const markHave = db.prepare("UPDATE shopping_items SET have = 1 WHERE list_id = ? AND name = ?");
    have.forEach((name) => markHave.run(id, name));
    return id;
  })();
  redirect(`/shopping/${listId}`);
}

export async function addRecipeToList(fd: FormData) {
  const recipeId = int(fd, "recipe_id");
  const servings = int(fd, "servings");
  const target = str(fd, "list_id");
  if (!recipeId) return;
  const recipe = db.prepare("SELECT title, servings FROM recipes WHERE id = ?").get(recipeId) as
    | { title: string; servings: number | null }
    | undefined;
  if (!recipe) return;
  const factor = servings && recipe.servings ? servings / recipe.servings : 1;
  const inputs = (
    db.prepare("SELECT name, quantity, unit FROM recipe_ingredients WHERE recipe_id = ?").all(recipeId) as {
      name: string;
      quantity: number | null;
      unit: string | null;
    }[]
  ).map((i) => ({ ...i, factor, source: recipe.title }));

  let listId = parseInt(target, 10);
  if (!Number.isFinite(listId) || !db.prepare("SELECT 1 FROM shopping_lists WHERE id = ?").get(listId)) {
    listId = Number(
      db
        .prepare("INSERT INTO shopping_lists (name, share_token) VALUES (?, ?)")
        .run(`${recipe.title} shopping`, newToken()).lastInsertRowid,
    );
  }
  mergeIntoList(listId, inputs);
  redirect(`/shopping/${listId}`);
}

function listIdForToken(token: string): number | null {
  const row = db.prepare("SELECT id FROM shopping_lists WHERE share_token = ?").get(token) as { id: number } | undefined;
  return row?.id ?? null;
}

// Lists can be changed by id (owner pages) or by share token (friends' pages).
function resolveList(fd: FormData): number | null {
  const token = str(fd, "token", 64);
  if (token) return listIdForToken(token);
  return int(fd, "list_id");
}

export async function addItemToList(fd: FormData) {
  const listId = resolveList(fd);
  const text = str(fd, "text", 200);
  if (!listId || !text) return;
  const by = str(fd, "by", 40);
  mergeIntoList(
    listId,
    parseIngredientBlock(text).map((p) => ({ name: p.name, quantity: p.quantity, unit: p.unit, sources: by ? [`added by ${by}`] : [] })),
  );
  refresh();
}

export async function setItemChecked(fd: FormData) {
  const listId = resolveList(fd);
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  const checked = str(fd, "checked") === "true";
  db.prepare("UPDATE shopping_items SET checked = ? WHERE id = ? AND list_id = ?").run(checked ? 1 : 0, itemId, listId);
  // Buying a running-low staple restocks it.
  if (checked) {
    db.prepare(
      "UPDATE staples SET low = 0 WHERE name = (SELECT name FROM shopping_items WHERE id = ? AND list_id = ?)",
    ).run(itemId, listId);
  }
  refresh();
}

// Rewrites one line, e.g. "2 cans chickpeas" in place of "1 can black beans".
// Where it came from and whether it's ticked are kept.
export async function updateItem(fd: FormData) {
  const listId = resolveList(fd);
  const itemId = int(fd, "item_id");
  const text = str(fd, "text", 200);
  if (!listId || !itemId || !text) return;
  const p = parseIngredientLine(text);
  db.prepare("UPDATE shopping_items SET name = ?, quantity = ?, unit = ?, aisle = ? WHERE id = ? AND list_id = ?").run(
    normalizeName(p.name),
    p.quantity,
    p.unit,
    p.unit && ["can", "jar", "bottle"].includes(p.unit) ? "Pantry" : classifyAisle(p.name),
    itemId,
    listId,
  );
  refresh();
}

export async function removeItem(fd: FormData) {
  const listId = resolveList(fd);
  const itemId = int(fd, "item_id");
  if (listId && itemId) db.prepare("DELETE FROM shopping_items WHERE id = ? AND list_id = ?").run(itemId, listId);
  refresh();
}

export async function clearChecked(fd: FormData) {
  const listId = int(fd, "list_id");
  if (listId) db.prepare("DELETE FROM shopping_items WHERE list_id = ? AND checked = 1").run(listId);
  refresh();
}

export async function renameList(fd: FormData) {
  const listId = int(fd, "list_id");
  const name = str(fd, "name", 120);
  if (listId && name) db.prepare("UPDATE shopping_lists SET name = ? WHERE id = ?").run(name, listId);
  refresh();
}

export async function resetShareLink(fd: FormData) {
  const listId = int(fd, "list_id");
  if (listId) db.prepare("UPDATE shopping_lists SET share_token = ? WHERE id = ?").run(newToken(), listId);
  refresh();
}

export async function deleteList(fd: FormData) {
  const listId = int(fd, "list_id");
  if (listId) db.prepare("DELETE FROM shopping_lists WHERE id = ?").run(listId);
  redirect("/shopping");
}


// Pulls a staple back onto one list ("I need it this time"), or folds it away again.
export async function setItemKeep(fd: FormData) {
  const listId = resolveList(fd);
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  // "Need it" also undoes "Have it".
  const keep = str(fd, "keep") === "true";
  db.prepare(`UPDATE shopping_items SET keep = ?${keep ? ", have = 0" : ""} WHERE id = ? AND list_id = ?`).run(
    keep ? 1 : 0,
    itemId,
    listId,
  );
  refresh();
}

// ---------- Staples (Profile) ----------
// Owner only: these take list ids, never share tokens, so friends can't change your Profile.

// Adds a staple (or restocks an existing one) along with its preset pairings.
function insertStaple(name: string) {
  const row = db
    .prepare("INSERT INTO staples (name) VALUES (?) ON CONFLICT(name) DO UPDATE SET low = 0 RETURNING id")
    .get(name) as { id: number };
  addPresetCovers(db, row.id, name);
}

export async function addStaples(fd: FormData) {
  db.transaction(() => parseStapleNames(str(fd, "names", 2000)).forEach(insertStaple))();
  refresh();
}

// Records that a staple also covers another ingredient: "your salt covers sea salt".
export async function addStapleCover(fd: FormData) {
  const staple = str(fd, "staple", 60);
  const cover = normalizeName(str(fd, "cover", 60));
  if (!staple || !cover) return;
  const row = db.prepare("SELECT id FROM staples WHERE name = ?").get(staple) as { id: number } | undefined;
  if (row) db.prepare("INSERT OR IGNORE INTO staple_covers (staple_id, name) VALUES (?, ?)").run(row.id, cover);
  refresh();
}

// ---------- Preview actions that can be undone ----------
// The shopping preview keeps a history of these so the latest one can be reversed.

export type PreviewChange =
  | { kind: "staple"; name: string; created: boolean; wasLow: boolean }
  | { kind: "cover"; staple: string; cover: string };

export async function alwaysHaveFromPreview(name: string): Promise<PreviewChange | null> {
  const [staple] = parseStapleNames(name);
  if (!staple) return null;
  const before = db.prepare("SELECT low FROM staples WHERE name = ?").get(staple) as { low: number } | undefined;
  insertStaple(staple);
  refresh();
  return { kind: "staple", name: staple, created: !before, wasLow: before?.low === 1 };
}

export async function coverFromPreview(staple: string, cover: string): Promise<PreviewChange | null> {
  const name = normalizeName(cover.slice(0, 60));
  const row = db.prepare("SELECT id FROM staples WHERE name = ?").get(staple) as { id: number } | undefined;
  if (!row || !name) return null;
  const res = db.prepare("INSERT OR IGNORE INTO staple_covers (staple_id, name) VALUES (?, ?)").run(row.id, name);
  refresh();
  // Nothing to undo if the pairing was already there.
  return res.changes ? { kind: "cover", staple, cover: name } : null;
}

export async function undoPreviewChange(change: PreviewChange) {
  if (change.kind === "staple") {
    // A brand-new staple is removed; an existing one goes back to how it was.
    if (change.created) db.prepare("DELETE FROM staples WHERE name = ?").run(change.name);
    else db.prepare("UPDATE staples SET low = ? WHERE name = ?").run(change.wasLow ? 1 : 0, change.name);
  } else {
    db.prepare(
      "DELETE FROM staple_covers WHERE name = ? AND staple_id = (SELECT id FROM staples WHERE name = ?)",
    ).run(change.cover, change.staple);
  }
  refresh();
}

export async function removeStapleCover(fd: FormData) {
  const stapleId = int(fd, "staple_id");
  const cover = str(fd, "cover", 60);
  if (stapleId && cover) db.prepare("DELETE FROM staple_covers WHERE staple_id = ? AND name = ?").run(stapleId, cover);
  refresh();
}

export async function removeStaple(fd: FormData) {
  const id = int(fd, "id");
  if (id) db.prepare("DELETE FROM staples WHERE id = ?").run(id);
  refresh();
}

export async function setStapleLow(fd: FormData) {
  const id = int(fd, "id");
  if (id) db.prepare("UPDATE staples SET low = ? WHERE id = ?").run(str(fd, "low") === "true" ? 1 : 0, id);
  refresh();
}

// "I always have this" from a shopping list line.
export async function alwaysHaveItem(fd: FormData) {
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  const item = db.prepare("SELECT name FROM shopping_items WHERE id = ? AND list_id = ?").get(itemId, listId) as
    | { name: string }
    | undefined;
  if (!item) return;
  db.transaction(() => {
    insertStaple(item.name);
    db.prepare("UPDATE shopping_items SET keep = 0, have = 0 WHERE id = ?").run(itemId);
  })();
  refresh();
}
