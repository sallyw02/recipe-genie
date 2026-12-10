import "server-only";
import { connection } from "next/server";
import { cleanText, isRowId, likePattern } from "./constants";
import { sql } from "./db";
import { addDays, todayISO } from "./dates";
import { aggregateIngredients, AISLES, type AggregateInput, type Aisle } from "./ingredients";
import { requireUser, requireUserId } from "./session";

// Without connection() these reads would run once at build time and be baked into the
// prerendered page. Every read of private data is limited to the signed-in user.

export interface Recipe {
  id: number;
  title: string;
  description: string;
  source_type: string;
  source_url: string;
  image_url: string;
  emoji: string;
  cuisine: string;
  category: string;
  tags: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  instructions: string;
  notes: string;
  favorite: number;
  created_at: Date;
  updated_at: Date;
}

export interface RecipeIngredient {
  id: number;
  position: number;
  raw: string;
  quantity: number | null;
  unit: string | null;
  name: string;
  note: string | null;
}

export type RecipeSummary = Pick<
  Recipe,
  "id" | "title" | "image_url" | "emoji" | "cuisine" | "category" | "servings" | "source_type" | "source_url" | "favorite" | "prep_minutes" | "cook_minutes"
> & { ingredient_count: number };

export interface RecipeFilters {
  q?: string;
  cuisine?: string;
  category?: string;
  favorites?: boolean;
}

// Today's date, read at request time rather than baked in at build time.
export async function getToday(): Promise<string> {
  await connection();
  return todayISO();
}

export async function listRecipes(filters: RecipeFilters = {}): Promise<RecipeSummary[]> {
  await connection();
  const userId = await requireUserId();
  const where = [sql`r.user_id = ${userId}`];
  if (filters.q) {
    const q = likePattern(filters.q);
    where.push(
      sql`(r.title ILIKE ${q} OR r.description ILIKE ${q} OR r.cuisine ILIKE ${q}
        OR EXISTS (SELECT 1 FROM recipe_ingredients i WHERE i.recipe_id = r.id AND i.name ILIKE ${q}))`,
    );
  }
  if (filters.cuisine) where.push(sql`LOWER(r.cuisine) = LOWER(${cleanText(filters.cuisine)})`);
  if (filters.category) where.push(sql`r.category = ${cleanText(filters.category)}`);
  if (filters.favorites) where.push(sql`r.favorite = 1`);
  const filter = where.reduce((acc, clause, i) => sql`${acc} ${i ? sql`AND` : sql`WHERE`} ${clause}`, sql``);

  return [
    ...(await sql<RecipeSummary[]>`
      SELECT r.id, r.title, r.image_url, r.emoji, r.cuisine, r.category, r.servings, r.source_type,
             r.source_url, r.favorite, r.prep_minutes, r.cook_minutes,
             (SELECT COUNT(*)::int FROM recipe_ingredients i WHERE i.recipe_id = r.id) AS ingredient_count
      FROM recipes r
      ${filter}
      ORDER BY r.favorite DESC, r.updated_at DESC, r.id`),
  ];
}

export async function getRecipe(id: number): Promise<(Recipe & { ingredients: RecipeIngredient[] }) | null> {
  await connection();
  if (!isRowId(id)) return null;
  const userId = await requireUserId();
  const [recipe] = await sql<Recipe[]>`SELECT * FROM recipes WHERE id = ${id} AND user_id = ${userId}`;
  if (!recipe) return null;
  const ingredients = await sql<RecipeIngredient[]>`
    SELECT id, position, raw, quantity, unit, name, note FROM recipe_ingredients WHERE recipe_id = ${id} ORDER BY position`;
  return { ...recipe, ingredients: [...ingredients] };
}

export async function listFacets(): Promise<{ cuisines: string[]; categories: string[] }> {
  await connection();
  const userId = await requireUserId();
  const rows = await sql<Pick<Recipe, "cuisine" | "category">[]>`
    SELECT cuisine, category FROM recipes WHERE user_id = ${userId} ORDER BY id`;
  const cuisines = new Map<string, string>();
  const categories = new Set<string>();
  for (const r of rows) {
    if (r.cuisine) cuisines.set(r.cuisine.toLowerCase(), r.cuisine);
    if (r.category) categories.add(r.category);
  }
  return {
    cuisines: [...cuisines.values()].sort(),
    categories: [...categories],
  };
}

export interface RecipeOption {
  id: number;
  title: string;
  category: string;
  cuisine: string;
  servings: number | null;
}

export async function listRecipeOptions(): Promise<RecipeOption[]> {
  await connection();
  const userId = await requireUserId();
  return [
    ...(await sql<RecipeOption[]>`
      SELECT id, title, category, cuisine, servings FROM recipes WHERE user_id = ${userId}
      ORDER BY favorite DESC, LOWER(title) COLLATE "C", id`),
  ];
}

// ---------- Meal plan ----------

export interface PlannedMeal {
  id: number;
  date: string;
  slot: string;
  recipe_id: number | null;
  custom_title: string | null;
  servings: number | null;
  title: string;
  image_url: string | null;
  recipe_servings: number | null;
}

export async function getPlan(start: string, end: string): Promise<PlannedMeal[]> {
  await connection();
  const userId = await requireUserId();
  return [
    ...(await sql<PlannedMeal[]>`
      SELECT m.id, m.date, m.slot, m.recipe_id, m.custom_title, m.servings,
             COALESCE(r.title, m.custom_title, 'Untitled') AS title,
             r.image_url, r.servings AS recipe_servings
      FROM meal_plan m LEFT JOIN recipes r ON r.id = m.recipe_id
      WHERE m.user_id = ${userId} AND m.date BETWEEN ${start} AND ${end}
      ORDER BY m.date, m.id`),
  ];
}

export async function plannedIngredientInputs(start: string, end: string): Promise<AggregateInput[]> {
  await connection();
  const userId = await requireUserId();
  const rows = await sql<
    {
      name: string;
      quantity: number | null;
      unit: string | null;
      title: string;
      recipe_servings: number | null;
      servings: number | null;
    }[]
  >`
    SELECT i.name, i.quantity, i.unit, r.title, r.servings AS recipe_servings, m.servings
    FROM meal_plan m
    JOIN recipes r ON r.id = m.recipe_id
    JOIN recipe_ingredients i ON i.recipe_id = r.id
    WHERE m.user_id = ${userId} AND m.date BETWEEN ${start} AND ${end}
    ORDER BY m.date, m.id, i.position`;
  return rows.map((r) => ({
    name: r.name,
    quantity: r.quantity,
    unit: r.unit,
    source: r.title,
    factor: r.servings && r.recipe_servings ? r.servings / r.recipe_servings : 1,
  }));
}

export async function getPlannedShopping(start: string, end: string) {
  await connection();
  const userId = await requireUserId();
  const items = aggregateIngredients(await plannedIngredientInputs(start, end));
  const [meals] = await sql<{ total: number; with_recipe: number }[]>`
    SELECT COUNT(*)::int AS total, COUNT(recipe_id)::int AS with_recipe FROM meal_plan
    WHERE user_id = ${userId} AND date BETWEEN ${start} AND ${end}`;
  return { items, meals };
}

// ---------- Shopping lists ----------

export interface ShoppingList {
  id: number;
  name: string;
  start_date: string | null;
  end_date: string | null;
  created_at: Date;
}

export interface ShoppingItem {
  id: number;
  name: string;
  quantity: number | null;
  unit: string | null;
  aisle: Aisle;
  sources: string[];
  checked: boolean;
  keep: boolean;
  have: boolean;
}

export async function listShoppingLists(): Promise<(ShoppingList & { item_count: number; checked_count: number })[]> {
  await connection();
  const userId = await requireUserId();
  return [
    ...(await sql<(ShoppingList & { item_count: number; checked_count: number })[]>`
      SELECT l.*, COUNT(i.id)::int AS item_count, COALESCE(SUM(i.checked), 0)::int AS checked_count
      FROM shopping_lists l LEFT JOIN shopping_items i ON i.list_id = l.id
      WHERE l.user_id = ${userId}
      GROUP BY l.id ORDER BY l.created_at DESC, l.id DESC`),
  ];
}

async function itemsFor(listId: number): Promise<ShoppingItem[]> {
  const rows = await sql<
    (Omit<ShoppingItem, "sources" | "checked" | "keep" | "have"> & {
      sources: string;
      checked: number;
      keep: number;
      have: number;
    })[]
  >`SELECT id, name, quantity, unit, aisle, sources, checked, keep, have FROM shopping_items WHERE list_id = ${listId} ORDER BY id`;
  return rows
    .map((r) => ({ ...r, sources: JSON.parse(r.sources) as string[], checked: r.checked === 1, keep: r.keep === 1, have: r.have === 1 }))
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

export async function getShoppingList(id: number) {
  await connection();
  if (!isRowId(id)) return null;
  const userId = await requireUserId();
  const [list] = await sql<ShoppingList[]>`SELECT * FROM shopping_lists WHERE id = ${id} AND user_id = ${userId}`;
  return list ? { ...list, items: await itemsFor(list.id) } : null;
}

// The newest saved list whose dates cover every day from start to end, so the Shopping page can point
// to it instead of building a duplicate. Lists without dates never count.
export async function getListCovering(start: string, end: string): Promise<{ id: number; name: string } | null> {
  await connection();
  const userId = await requireUserId();
  const [list] = await sql<{ id: number; name: string }[]>`
    SELECT id, name FROM shopping_lists
    WHERE user_id = ${userId} AND start_date <= ${start} AND end_date >= ${end}
    ORDER BY created_at DESC, id DESC LIMIT 1`;
  return list ?? null;
}

// Feeds the Plan card on Home: how many meals are planned this week, next week (Monday to
// Sunday) and any time after that, counting free-text meals too.
export async function getDashboard(today: string, weekEnd: string, weekStart: string) {
  await connection();
  const userId = await requireUserId();
  const nextStart = addDays(weekStart, 7);
  const nextEnd = addDays(weekStart, 13);
  const [{ recipes, lists, this_week, next_week, later }] = await sql<
    { recipes: number; lists: number; this_week: number; next_week: number; later: number }[]
  >`
    SELECT (SELECT COUNT(*)::int FROM recipes WHERE user_id = ${userId}) AS recipes,
           (SELECT COUNT(*)::int FROM shopping_lists WHERE user_id = ${userId}) AS lists,
           (SELECT COUNT(*)::int FROM meal_plan
            WHERE user_id = ${userId} AND date BETWEEN ${weekStart} AND ${addDays(weekStart, 6)}) AS this_week,
           (SELECT COUNT(*)::int FROM meal_plan
            WHERE user_id = ${userId} AND date BETWEEN ${nextStart} AND ${nextEnd}) AS next_week,
           (SELECT COUNT(*)::int FROM meal_plan WHERE user_id = ${userId} AND date > ${nextEnd}) AS later`;
  return { counts: { recipes, lists }, planned: { thisWeek: this_week, nextWeek: next_week, later }, upcoming: await getPlan(today, weekEnd) };
}

export async function getAccountEmail(): Promise<string> {
  await connection();
  return (await requireUser()).email;
}

// True until a new account has opened the tutorial once. See tutorial.ts.
export async function isTutorialPending(): Promise<boolean> {
  await connection();
  return (await requireUser()).tutorialPending;
}
