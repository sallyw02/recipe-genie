"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { isEmail, passwordProblem, RESET_COOKIE } from "./auth";
import { CATEGORIES, cleanText, guessSourceType, isRowId, MEAL_SLOTS, SOURCE_TYPES } from "./constants";
import { plannedIngredientInputs } from "./data";
import { addDays, formatRange, isISODate } from "./dates";
import { sql, type Transaction } from "./db";
import {
  aggregateIngredients,
  type AggregateInput,
  classifyAisle,
  normalizeName,
  parseIngredientBlock,
  parseIngredientLine,
} from "./ingredients";
import { fetchRecipePage } from "./fetch-page";
import { draftForStorage, extractRecipeFromHtml, type RecipeDraft } from "./recipe-import";
import { requireUserId } from "./session";
import { parseStapleNames, presetCovers } from "./staples";
import { supabaseServer } from "./supabase";

export interface FormState {
  error?: string;
  notice?: string;
}

function cleanString(v: unknown, max = 20000): string {
  return typeof v === "string" ? cleanText(v).trim().slice(0, max) : "";
}

function str(fd: FormData, key: string, max = 20000): string {
  return cleanString(fd.get(key), max);
}

function int(fd: FormData, key: string): number | null {
  const n = parseInt(str(fd, key), 10);
  return isRowId(n) ? n : null;
}

function oneOf<T extends string>(value: string, options: readonly { value: T }[], fallback: T | ""): T | "" {
  return options.some((o) => o.value === value) ? (value as T) : fallback;
}

// Limits an item query to a list the user owns.
function inOwnList(listId: number, userId: string) {
  return sql`list_id = ${listId} AND list_id IN (SELECT id FROM shopping_lists WHERE user_id = ${userId})`;
}

function normalizeTags(raw: string): string {
  return [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].join(", ");
}

async function writeIngredients(tx: Transaction, recipeId: number, text: string) {
  await tx`DELETE FROM recipe_ingredients WHERE recipe_id = ${recipeId}`;
  for (const [i, p] of parseIngredientBlock(text).entries()) {
    await tx`INSERT INTO recipe_ingredients (recipe_id, position, raw, quantity, unit, name, note)
             VALUES (${recipeId}, ${i}, ${p.raw}, ${p.quantity}, ${p.unit}, ${p.name}, ${p.note})`;
  }
}

// ---------- Accounts ----------

// Passwords skip str(), which would trim them and change what the person typed.
function password(fd: FormData, key = "password"): string {
  const value = fd.get(key);
  return typeof value === "string" ? value : "";
}

export async function logIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email", 254);
  if (!isEmail(email)) return { error: "Enter your email address." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password: password(fd) });
  if (error) {
    return { error: error.status === 429 ? "Too many attempts. Wait a little and try again." : "That email and password don't match." };
  }
  redirect("/");
}

export async function signUp(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email", 254);
  if (!isEmail(email)) return { error: "Enter your email address." };
  const problem = passwordProblem(password(fd));
  if (problem) return { error: problem };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({ email, password: password(fd) });
  if (error?.code === "user_already_exists") return { error: "That email already has an account. Try logging in." };
  if (error) return { error: error.status === 429 ? "Too many attempts. Wait a little and try again." : "Couldn't create your account. Try again." };
  // No session means Supabase is set to confirm email addresses first.
  if (!data.session) return { notice: "Check your email to confirm your account, then log in." };
  redirect("/");
}

export async function logOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email", 254);
  if (!isEmail(email)) return { error: "Enter your email address." };
  const origin = (await headers()).get("origin") ?? "";
  const supabase = await supabaseServer();
  // The reply is the same either way, so this page can't reveal who has an account.
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback` });
  if (error?.status === 429) return { error: "Reset emails are limited. Wait up to an hour and try again." };
  return { notice: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUserId();
  const store = await cookies();
  if (!store.has(RESET_COOKIE)) return { error: "This page needs a fresh reset link. Ask for a new one from the login page." };
  const problem = passwordProblem(password(fd));
  if (problem) return { error: problem };
  if (password(fd) !== password(fd, "confirm")) return { error: "Those passwords don't match." };
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ password: password(fd) });
  if (error?.code === "same_password") return { error: "Choose a different password from your current one." };
  if (error) return { error: "Couldn't update your password. Try the reset link again." };
  store.delete(RESET_COOKIE);
  redirect("/");
}

// ---------- Recipes ----------

export async function saveRecipe(_prev: FormState, fd: FormData): Promise<FormState> {
  const userId = await requireUserId();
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

  const recipeId = await sql.begin(async (tx) => {
    let rid = id;
    if (rid) {
      const res = await tx`UPDATE recipes SET ${tx(values)}, updated_at = now() WHERE id = ${rid} AND user_id = ${userId}`;
      if (res.count === 0) return null;
    } else {
      const [row] = await tx<{ id: number }[]>`INSERT INTO recipes ${tx({ ...values, user_id: userId })} RETURNING id`;
      rid = row.id;
    }
    await writeIngredients(tx, rid, str(fd, "ingredients"));
    return rid;
  });

  if (!recipeId) return { error: "That recipe no longer exists." };
  redirect(`/recipes/${recipeId}`);
}

function insertDraft(draft: RecipeDraft, url: string, userId: string): Promise<number> {
  return sql.begin(async (tx) => {
    const [{ id }] = await tx<{ id: number }[]>`
      INSERT INTO recipes (user_id, title, description, source_type, source_url, image_url, cuisine, category, tags,
        servings, prep_minutes, cook_minutes, instructions)
      VALUES (${userId}, ${draft.title || "Imported recipe"}, ${draft.description}, ${guessSourceType(url)}, ${url}, ${draft.imageUrl},
        ${draft.cuisine}, ${draft.category}, ${draft.tags.join(", ")}, ${draft.servings}, ${draft.prepMinutes},
        ${draft.cookMinutes}, ${draft.instructions.join("\n")})
      RETURNING id`;
    await writeIngredients(tx, id, draft.ingredients.join("\n"));
    return id;
  });
}

export async function importRecipeFromUrl(_prev: FormState, fd: FormData): Promise<FormState> {
  const userId = await requireUserId();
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
  const id = await insertDraft(draftForStorage(draft), url, userId);
  redirect(method === "structured" ? `/recipes/${id}?imported=1` : `/recipes/${id}/edit?imported=partial`);
}

export async function deleteRecipe(fd: FormData) {
  const userId = await requireUserId();
  const id = int(fd, "id");
  if (id) await sql`DELETE FROM recipes WHERE id = ${id} AND user_id = ${userId}`;
  redirect("/recipes");
}

export async function toggleFavorite(fd: FormData) {
  const userId = await requireUserId();
  const id = int(fd, "id");
  if (id) await sql`UPDATE recipes SET favorite = 1 - favorite WHERE id = ${id} AND user_id = ${userId}`;
  refresh();
}

// ---------- Meal plan ----------

export async function addMeal(_prev: FormState, fd: FormData): Promise<FormState> {
  const userId = await requireUserId();
  const date = str(fd, "date");
  const slot = oneOf(str(fd, "slot"), MEAL_SLOTS, "");
  const recipeId = int(fd, "recipe_id");
  const customTitle = str(fd, "custom_title", 200);
  const servings = int(fd, "servings");
  if (!isISODate(date)) return { error: "Pick a date." };
  if (!slot) return { error: "Pick a meal." };
  if (!recipeId && !customTitle) return { error: "Choose a recipe or type what you're having." };
  if (recipeId && !(await sql`SELECT 1 FROM recipes WHERE id = ${recipeId} AND user_id = ${userId}`).length) {
    return { error: "Recipe not found." };
  }

  await sql`INSERT INTO meal_plan (user_id, date, slot, recipe_id, custom_title, servings)
            VALUES (${userId}, ${date}, ${slot}, ${recipeId}, ${recipeId ? null : customTitle}, ${servings})`;
  refresh();
  return {};
}

export async function removeMeal(fd: FormData) {
  const userId = await requireUserId();
  const id = int(fd, "id");
  if (id) await sql`DELETE FROM meal_plan WHERE id = ${id} AND user_id = ${userId}`;
  refresh();
}

export async function copyWeek(fd: FormData) {
  const userId = await requireUserId();
  const from = str(fd, "from");
  const to = str(fd, "to");
  if (!isISODate(from) || !isISODate(to)) return;
  const meals = await sql<{ date: string; slot: string; recipe_id: number | null; custom_title: string | null; servings: number | null }[]>`
    SELECT date, slot, recipe_id, custom_title, servings FROM meal_plan
    WHERE user_id = ${userId} AND date BETWEEN ${from} AND ${addDays(from, 6)} ORDER BY id`;
  const offset = Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  await sql.begin(async (tx) => {
    for (const m of meals) {
      await tx`INSERT INTO meal_plan (user_id, date, slot, recipe_id, custom_title, servings)
               VALUES (${userId}, ${addDays(m.date, offset)}, ${m.slot}, ${m.recipe_id}, ${m.custom_title}, ${m.servings})`;
    }
  });
  refresh();
}

// ---------- Shopping lists ----------

async function insertItems(tx: Transaction, listId: number, inputs: AggregateInput[]) {
  const rows = aggregateIngredients(inputs).map((item) => ({
    list_id: listId,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    aisle: item.aisle,
    sources: JSON.stringify(item.sources),
  }));
  // One statement, because each statement is a network round trip to the database.
  if (rows.length) await tx`INSERT INTO shopping_items ${tx(rows)}`;
}

// Re-aggregates the list's unchecked items with new ones, so "2 eggs" + "3 eggs" becomes "5 eggs".
// Checked items are already bought and stay untouched.
async function mergeIntoList(tx: Transaction, listId: number, userId: string, inputs: AggregateInput[]) {
  // Two merges at once would each re-add the same items, so they take turns.
  const [own] = await tx`SELECT 1 FROM shopping_lists WHERE id = ${listId} AND user_id = ${userId} FOR UPDATE`;
  if (!own) return;
  const existing = await tx<{ name: string; quantity: number | null; unit: string | null; sources: string }[]>`
    SELECT name, quantity, unit, sources FROM shopping_items WHERE list_id = ${listId} AND checked = 0 ORDER BY id`;
  await tx`DELETE FROM shopping_items WHERE list_id = ${listId} AND checked = 0`;
  await insertItems(tx, listId, [
    ...existing.map((e) => ({ name: e.name, quantity: e.quantity, unit: e.unit, sources: JSON.parse(e.sources) as string[] })),
    ...inputs,
  ]);
}

export async function createListFromPlan(fd: FormData) {
  const userId = await requireUserId();
  const start = str(fd, "start");
  const end = str(fd, "end");
  if (!isISODate(start) || !isISODate(end) || end < start) return;
  const name = str(fd, "name", 120) || `Groceries ${formatRange(start, end)}`;
  const inputs = await plannedIngredientInputs(start, end);
  const listId = await sql.begin(async (tx) => {
    const [{ id }] = await tx<{ id: number }[]>`
      INSERT INTO shopping_lists (user_id, name, start_date, end_date) VALUES (${userId}, ${name}, ${start}, ${end}) RETURNING id`;
    await insertItems(tx, id, inputs);
    // Items you said you already have ("Have it") start folded away on this list.
    const have = fd.getAll("have").map((v) => cleanString(v)).filter(Boolean).slice(0, 500);
    if (have.length) await tx`UPDATE shopping_items SET have = 1 WHERE list_id = ${id} AND name IN ${tx(have)}`;
    return id;
  });
  redirect(`/shopping/${listId}`);
}

export async function addRecipeToList(fd: FormData) {
  const userId = await requireUserId();
  const recipeId = int(fd, "recipe_id");
  const servings = int(fd, "servings");
  const target = int(fd, "list_id");
  if (!recipeId) return;
  const [recipe] = await sql<{ title: string; servings: number | null }[]>`
    SELECT title, servings FROM recipes WHERE id = ${recipeId} AND user_id = ${userId}`;
  if (!recipe) return;
  const factor = servings && recipe.servings ? servings / recipe.servings : 1;
  const ingredients = await sql<{ name: string; quantity: number | null; unit: string | null }[]>`
    SELECT name, quantity, unit FROM recipe_ingredients WHERE recipe_id = ${recipeId} ORDER BY position`;
  const inputs = ingredients.map((i) => ({ ...i, factor, source: recipe.title }));

  const listId = await sql.begin(async (tx) => {
    let id = target;
    if (!id || !(await tx`SELECT 1 FROM shopping_lists WHERE id = ${id} AND user_id = ${userId}`).length) {
      const [row] = await tx<{ id: number }[]>`
        INSERT INTO shopping_lists (user_id, name) VALUES (${userId}, ${`${recipe.title} shopping`}) RETURNING id`;
      id = row.id;
    }
    await mergeIntoList(tx, id, userId, inputs);
    return id;
  });
  redirect(`/shopping/${listId}`);
}

export async function addItemToList(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const text = str(fd, "text", 200);
  if (!listId || !text) return;
  const inputs = parseIngredientBlock(text).map((p) => ({ name: p.name, quantity: p.quantity, unit: p.unit, sources: [] }));
  await sql.begin((tx) => mergeIntoList(tx, listId, userId, inputs));
  refresh();
}

export async function setItemChecked(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  const checked = str(fd, "checked") === "true";
  await sql.begin(async (tx) => {
    await tx`UPDATE shopping_items SET checked = ${checked ? 1 : 0} WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
    // Buying a running-low staple restocks it.
    if (checked) {
      await tx`UPDATE staples SET low = 0 WHERE user_id = ${userId}
                AND name = (SELECT name FROM shopping_items WHERE id = ${itemId} AND ${inOwnList(listId, userId)})`;
    }
  });
  refresh();
}

// Rewrites one line, e.g. "2 cans chickpeas" in place of "1 can black beans".
// Where it came from and whether it's ticked are kept.
export async function updateItem(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  const text = str(fd, "text", 200);
  if (!listId || !itemId || !text) return;
  const p = parseIngredientLine(text);
  const aisle = p.unit && ["can", "jar", "bottle"].includes(p.unit) ? "Pantry" : classifyAisle(p.name);
  await sql`UPDATE shopping_items SET name = ${normalizeName(p.name)}, quantity = ${p.quantity}, unit = ${p.unit}, aisle = ${aisle}
            WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  refresh();
}

export async function removeItem(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (listId && itemId) await sql`DELETE FROM shopping_items WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  refresh();
}

export async function clearChecked(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  if (listId) await sql`DELETE FROM shopping_items WHERE ${inOwnList(listId, userId)} AND checked = 1`;
  refresh();
}

export async function renameList(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const name = str(fd, "name", 120);
  if (listId && name) await sql`UPDATE shopping_lists SET name = ${name} WHERE id = ${listId} AND user_id = ${userId}`;
  refresh();
}

export async function deleteList(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  if (listId) await sql`DELETE FROM shopping_lists WHERE id = ${listId} AND user_id = ${userId}`;
  redirect("/shopping");
}


// Pulls a staple back onto one list ("I need it this time"), or folds it away again.
export async function setItemKeep(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  // "Need it" also undoes "Have it".
  const keep = str(fd, "keep") === "true";
  await sql`UPDATE shopping_items SET keep = ${keep ? 1 : 0}${keep ? sql`, have = 0` : sql``}
            WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  refresh();
}

// ---------- Staples (Profile) ----------

// Adds a staple (or restocks an existing one) along with its preset pairings.
async function insertStaple(tx: Transaction, name: string, userId: string) {
  const [row] = await tx<{ id: number }[]>`
    INSERT INTO staples (user_id, name) VALUES (${userId}, ${name})
    ON CONFLICT (user_id, name) DO UPDATE SET low = 0 RETURNING id`;
  for (const cover of presetCovers(name)) {
    await tx`INSERT INTO staple_covers (staple_id, name) VALUES (${row.id}, ${cover}) ON CONFLICT DO NOTHING`;
  }
}

export async function addStaples(fd: FormData) {
  const userId = await requireUserId();
  await sql.begin(async (tx) => {
    for (const name of parseStapleNames(str(fd, "names", 2000))) await insertStaple(tx, name, userId);
  });
  refresh();
}

// Records that a staple also covers another ingredient: "your salt covers sea salt".
export async function addStapleCover(fd: FormData) {
  const userId = await requireUserId();
  const staple = str(fd, "staple", 60);
  const cover = normalizeName(str(fd, "cover", 60));
  if (!staple || !cover) return;
  const [row] = await sql<{ id: number }[]>`SELECT id FROM staples WHERE user_id = ${userId} AND name = ${staple}`;
  if (row) await sql`INSERT INTO staple_covers (staple_id, name) VALUES (${row.id}, ${cover}) ON CONFLICT DO NOTHING`;
  refresh();
}

// ---------- Preview actions that can be undone ----------
// The shopping preview keeps a history of these so the latest one can be reversed.

export type PreviewChange =
  | { kind: "staple"; name: string; created: boolean; wasLow: boolean }
  | { kind: "cover"; staple: string; cover: string };

export async function alwaysHaveFromPreview(name: string): Promise<PreviewChange | null> {
  const userId = await requireUserId();
  const [staple] = parseStapleNames(cleanString(name));
  if (!staple) return null;
  const [before] = await sql<{ low: number }[]>`SELECT low FROM staples WHERE user_id = ${userId} AND name = ${staple}`;
  await sql.begin((tx) => insertStaple(tx, staple, userId));
  refresh();
  return { kind: "staple", name: staple, created: !before, wasLow: before?.low === 1 };
}

export async function coverFromPreview(stapleName: string, cover: string): Promise<PreviewChange | null> {
  const userId = await requireUserId();
  const staple = cleanString(stapleName);
  const name = normalizeName(cleanString(cover, 60));
  if (!staple || !name) return null;
  const [row] = await sql<{ id: number }[]>`SELECT id FROM staples WHERE user_id = ${userId} AND name = ${staple}`;
  if (!row) return null;
  const res = await sql`INSERT INTO staple_covers (staple_id, name) VALUES (${row.id}, ${name}) ON CONFLICT DO NOTHING`;
  refresh();
  // Nothing to undo if the pairing was already there.
  return res.count ? { kind: "cover", staple, cover: name } : null;
}

export async function undoPreviewChange(change: PreviewChange) {
  const userId = await requireUserId();
  if (change?.kind === "staple") {
    const name = cleanString(change.name);
    // A brand-new staple is removed; an existing one goes back to how it was.
    if (change.created) await sql`DELETE FROM staples WHERE user_id = ${userId} AND name = ${name}`;
    else await sql`UPDATE staples SET low = ${change.wasLow ? 1 : 0} WHERE user_id = ${userId} AND name = ${name}`;
  } else if (change?.kind === "cover") {
    const staple = cleanString(change.staple);
    const cover = cleanString(change.cover);
    await sql`DELETE FROM staple_covers WHERE name = ${cover}
              AND staple_id = (SELECT id FROM staples WHERE user_id = ${userId} AND name = ${staple})`;
  }
  refresh();
}

export async function removeStapleCover(fd: FormData) {
  const userId = await requireUserId();
  const stapleId = int(fd, "staple_id");
  const cover = str(fd, "cover", 60);
  if (stapleId && cover) {
    await sql`DELETE FROM staple_covers WHERE name = ${cover}
              AND staple_id = (SELECT id FROM staples WHERE id = ${stapleId} AND user_id = ${userId})`;
  }
  refresh();
}

export async function removeStaple(fd: FormData) {
  const userId = await requireUserId();
  const id = int(fd, "id");
  if (id) await sql`DELETE FROM staples WHERE id = ${id} AND user_id = ${userId}`;
  refresh();
}

export async function setStapleLow(fd: FormData) {
  const userId = await requireUserId();
  const id = int(fd, "id");
  if (id) await sql`UPDATE staples SET low = ${str(fd, "low") === "true" ? 1 : 0} WHERE id = ${id} AND user_id = ${userId}`;
  refresh();
}

// "I always have this" from a shopping list line.
export async function alwaysHaveItem(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  const [item] = await sql<{ name: string }[]>`SELECT name FROM shopping_items WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  if (!item) return;
  await sql.begin(async (tx) => {
    await insertStaple(tx, item.name, userId);
    await tx`UPDATE shopping_items SET keep = 0, have = 0 WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  });
  refresh();
}
