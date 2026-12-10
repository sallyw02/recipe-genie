"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { aiConfigured, organizeRecipeText } from "./ai";
import { isEmail, passwordProblem, RESET_COOKIE } from "./auth";
import {
  CATEGORIES,
  cleanText,
  cuisineOf,
  guessSourceType,
  isRowId,
  MEAL_SLOTS,
  PASTE_INSTEAD,
  siteBlocksImport,
  SOURCE_TYPES,
} from "./constants";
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
import { autoEmoji, emojiToSave } from "./emoji";
import { fetchRecipePage } from "./fetch-page";
import { DAILY_AI_IMPORTS, MAX_AI_CHARS, type OrganizedRecipe } from "./recipe-ai";
import { draftForStorage, extractRecipeFromHtml, type RecipeDraft, websiteTextForAi } from "./recipe-import";
import { requireUserId } from "./session";
import { TUTORIAL_KEY, TUTORIAL_PENDING, TUTORIAL_SEEN } from "./tutorial";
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
  const { data, error } = await supabase.auth.signUp({
    email,
    password: password(fd),
    options: { data: { [TUTORIAL_KEY]: TUTORIAL_PENDING } },
  });
  if (error?.code === "user_already_exists") return { error: "That email already has an account. Try logging in." };
  if (error) return { error: error.status === 429 ? "Too many attempts. Wait a little and try again." : "Couldn't create your account. Try again." };
  // No session means Supabase is set to confirm email addresses first.
  if (!data.session) return { notice: "Check your email to confirm your account, then log in." };
  redirect("/");
}

// Called when the tutorial opens by itself, so it shows once per account.
export async function markTutorialSeen() {
  await requireUserId();
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ data: { [TUTORIAL_KEY]: TUTORIAL_SEEN } });
  if (error) {
    // The tour opens once per visit anyway, so the next visit simply tries again.
    console.error("Couldn't mark the tutorial as seen", error.message);
    return refresh();
  }
  // The session token still says "pending" until it is reissued. If this fails, the next
  // automatic token refresh picks up the change.
  await supabase.auth.refreshSession();
  refresh();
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
  // Only a listed cuisine or a blank is written. Anything else is an older recipe's own cuisine,
  // shown in the menu so editing keeps it, and it is left as saved.
  const typedCuisine = str(fd, "cuisine", 60);
  const cuisine = cuisineOf(typedCuisine);
  const category = oneOf(str(fd, "category"), CATEGORIES, "");
  const values = {
    title,
    description: str(fd, "description"),
    source_type: oneOf(str(fd, "source_type"), SOURCE_TYPES, sourceUrl ? guessSourceType(sourceUrl) : "manual"),
    source_url: sourceUrl,
    image_url: str(fd, "image_url", 2000),
    emoji: emojiToSave(str(fd, "emoji", 200), title, category).join(" "),
    ...(cuisine || !typedCuisine ? { cuisine } : {}),
    category,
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

export interface LinkResult {
  // Text for the AI to organize.
  text?: string;
  // What the rules read from the page. Its photo is always used, and its recipe when AI can't help.
  draft?: RecipeDraft;
  // Whether the page publishes recipe data, so the rules' reading can stand in for AI.
  rulesFound?: boolean;
  // Why the page couldn't be used. The form asks for the copied text instead.
  error?: string;
}

// Reads a recipe website for "Fill in recipe". Nothing is saved, so the person reviews the
// filled form first, and there is no refresh().
export async function readRecipeLink(fd: FormData): Promise<LinkResult> {
  await requireUserId();
  const url = str(fd, "url", 2000);
  try {
    new URL(url);
  } catch {
    return { error: "Paste a full link, starting with https://" };
  }
  if (siteBlocksImport(url)) return { error: `That site can't be opened by the app. ${PASTE_INSTEAD}` };

  let html: string;
  try {
    html = await fetchRecipePage(url);
  } catch (e) {
    return { error: `Couldn't open that page. ${e instanceof Error ? e.message : ""} ${PASTE_INSTEAD}`.replace(/\s+/g, " ") };
  }

  const result = extractRecipeFromHtml(html);
  const text = websiteTextForAi(html, result);
  if (!text) return { error: `No recipe found on that page. ${PASTE_INSTEAD}` };
  return { text, draft: draftForStorage(result.draft), rulesFound: result.method === "structured" };
}

export interface OrganizeResult {
  recipe?: OrganizedRecipe;
  // Why AI couldn't help. The form decides what to do instead.
  fallback?: string;
  error?: string;
}

// Counts one AI import for today before the call, so parallel requests can't pass the limit.
// Returns the day it was counted on, or null when the daily limit is already reached.
async function takeAiImport(userId: string): Promise<string | null> {
  const [row] = await sql<{ day: string }[]>`
    INSERT INTO ai_import_usage (user_id, day, count)
    VALUES (${userId}, (now() AT TIME ZONE 'utc')::date, 1)
    ON CONFLICT (user_id, day) DO UPDATE SET count = ai_import_usage.count + 1
      WHERE ai_import_usage.count < ${DAILY_AI_IMPORTS}
    RETURNING day::text`;
  return row?.day ?? null;
}

// Hands back an import whose AI call failed, so only useful results count toward the limit.
async function giveBackAiImport(userId: string, day: string) {
  await sql`UPDATE ai_import_usage SET count = count - 1 WHERE user_id = ${userId} AND day = ${day}::date AND count > 0`;
}

// Returns the organized recipe to fill the form instead of saving it, so the person reviews
// it first. Only the usage count is written, and no page shows it, so there is no refresh().
export async function organizeRecipe(fd: FormData): Promise<OrganizeResult> {
  const userId = await requireUserId();
  const text = str(fd, "text", MAX_AI_CHARS + 1);
  if (!text) return { error: "Paste a caption or recipe text first." };
  if (text.length > MAX_AI_CHARS) {
    return { error: `That's too long for AI to organize. It takes up to ${MAX_AI_CHARS.toLocaleString("en-US")} characters.` };
  }

  if (!aiConfigured()) return { fallback: "AI import isn't set up yet." };

  let day: string | null = null;
  try {
    day = await takeAiImport(userId);
    if (!day) {
      return { fallback: `You've organized ${DAILY_AI_IMPORTS} recipes with AI today.` };
    }
    const recipe = await organizeRecipeText(text);
    if (recipe) return { recipe };
    await giveBackAiImport(userId, day);
    return { fallback: "AI couldn't find a recipe in that text." };
  } catch (e) {
    console.error("AI import failed:", e instanceof Error ? e.message : e);
    if (day) await giveBackAiImport(userId, day).catch(() => {});
    return { fallback: "AI import isn't working right now." };
  }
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
  const servings = int(fd, "servings");
  if (!isISODate(date)) return { error: "Pick a date." };
  if (!slot) return { error: "Pick a meal." };

  if (recipeId) {
    if (!(await sql`SELECT 1 FROM recipes WHERE id = ${recipeId} AND user_id = ${userId}`).length) {
      return { error: "Recipe not found." };
    }
    await sql`INSERT INTO meal_plan (user_id, date, slot, recipe_id, servings)
              VALUES (${userId}, ${date}, ${slot}, ${recipeId}, ${servings})`;
    refresh();
    return {};
  }

  // A new dish typed in the planner: saved as a recipe and planned in one step.
  const title = str(fd, "title", 200);
  const ingredients = str(fd, "ingredients");
  if (!title) return { error: "Choose a recipe or name a new one." };
  if (!parseIngredientBlock(ingredients).length) return { error: "Add at least one ingredient." };
  await sql.begin(async (tx) => {
    const [{ id }] = await tx<{ id: number }[]>`
      INSERT INTO recipes (user_id, title, servings, emoji)
      VALUES (${userId}, ${title}, ${servings}, ${autoEmoji(title).join(" ")}) RETURNING id`;
    await writeIngredients(tx, id, ingredients);
    await tx`INSERT INTO meal_plan (user_id, date, slot, recipe_id, servings)
             VALUES (${userId}, ${date}, ${slot}, ${id}, ${servings})`;
  });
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
    // Items you said you already have ("Have it") start folded away on this list,
    // and staples you added back stay on it.
    const names = (key: string) => fd.getAll(key).map((v) => cleanString(v, 200)).filter(Boolean).slice(0, 500);
    const have = names("have");
    const keep = names("keep");
    if (have.length) await tx`UPDATE shopping_items SET have = 1 WHERE list_id = ${id} AND name IN ${tx(have)}`;
    if (keep.length) await tx`UPDATE shopping_items SET keep = 1 WHERE list_id = ${id} AND name IN ${tx(keep)}`;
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
  // Something you typed yourself stays on the list, even a pantry staple like soy sauce.
  const names = inputs.map((i) => normalizeName(i.name)).filter(Boolean);
  await sql.begin(async (tx) => {
    await mergeIntoList(tx, listId, userId, inputs);
    if (names.length) {
      await tx`UPDATE shopping_items SET keep = 1
                WHERE ${inOwnList(listId, userId)} AND checked = 0 AND name IN ${tx(names)}`;
    }
  });
  refresh();
}

export async function setItemChecked(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  const checked = str(fd, "checked") === "true";
  await sql`UPDATE shopping_items SET checked = ${checked ? 1 : 0} WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  refresh();
}

// Rewrites one line, e.g. "2 cans chickpeas" in place of "1 can black beans".
// Where it came from and whether it's ticked are kept. An edited line stays on the
// list even if it now names a pantry staple.
export async function updateItem(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  const text = str(fd, "text", 200);
  if (!listId || !itemId || !text) return;
  const p = parseIngredientLine(text);
  const aisle = p.unit && ["can", "jar", "bottle"].includes(p.unit) ? "Pantry" : classifyAisle(p.name);
  await sql`UPDATE shopping_items SET name = ${normalizeName(p.name)}, quantity = ${p.quantity}, unit = ${p.unit}, aisle = ${aisle}, keep = 1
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


// Adds a folded item back onto one list, or folds a staple away again.
export async function setItemKeep(fd: FormData) {
  const userId = await requireUserId();
  const listId = int(fd, "list_id");
  const itemId = int(fd, "item_id");
  if (!listId || !itemId) return;
  // "Add back" also undoes "Have it".
  const keep = str(fd, "keep") === "true";
  await sql`UPDATE shopping_items SET keep = ${keep ? 1 : 0}${keep ? sql`, have = 0` : sql``}
            WHERE id = ${itemId} AND ${inOwnList(listId, userId)}`;
  refresh();
}
