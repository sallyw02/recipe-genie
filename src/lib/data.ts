import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import { todayISO } from "./dates";
import { aggregateIngredients, AISLES, type AggregateInput, type Aisle } from "./ingredients";
import type { Staple } from "./staples";

// better-sqlite3 is synchronous, so without connection() these reads would run once
// at build time and be baked into the prerendered page.

export interface Recipe {
  id: number;
  title: string;
  description: string;
  source_type: string;
  source_url: string;
  image_url: string;
  cuisine: string;
  category: string;
  tags: string;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  instructions: string;
  notes: string;
  favorite: number;
  created_at: string;
  updated_at: string;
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
  "id" | "title" | "image_url" | "cuisine" | "category" | "tags" | "servings" | "source_type" | "favorite" | "prep_minutes" | "cook_minutes"
> & { ingredient_count: number };

export interface RecipeFilters {
  q?: string;
  cuisine?: string;
  category?: string;
  tag?: string;
  favorites?: boolean;
}

// Today's date, read at request time rather than baked in at build time.
export async function getToday(): Promise<string> {
  await connection();
  return todayISO();
}

export function splitTags(tags: string): string[] {
  return tags.split(",").map((t) => t.trim()).filter(Boolean);
}

export async function listRecipes(filters: RecipeFilters = {}): Promise<RecipeSummary[]> {
  await connection();
  const where: string[] = [];
  const params: Record<string, string> = {};
  if (filters.q) {
    where.push(
      `(r.title LIKE @q OR r.description LIKE @q OR r.tags LIKE @q OR r.cuisine LIKE @q
        OR EXISTS (SELECT 1 FROM recipe_ingredients i WHERE i.recipe_id = r.id AND i.name LIKE @q))`,
    );
    params.q = `%${filters.q}%`;
  }
  if (filters.cuisine) {
    where.push("r.cuisine = @cuisine COLLATE NOCASE");
    params.cuisine = filters.cuisine;
  }
  if (filters.category) {
    where.push("r.category = @category");
    params.category = filters.category;
  }
  if (filters.tag) {
    where.push("(',' || REPLACE(r.tags, ', ', ',') || ',') LIKE @tag");
    params.tag = `%,${filters.tag},%`;
  }
  if (filters.favorites) where.push("r.favorite = 1");

  return db
    .prepare(
      `SELECT r.id, r.title, r.image_url, r.cuisine, r.category, r.tags, r.servings, r.source_type,
              r.favorite, r.prep_minutes, r.cook_minutes,
              (SELECT COUNT(*) FROM recipe_ingredients i WHERE i.recipe_id = r.id) AS ingredient_count
       FROM recipes r
       ${where.length ? "WHERE " + where.join(" AND ") : ""}
       ORDER BY r.favorite DESC, r.updated_at DESC`,
    )
    .all(params) as RecipeSummary[];
}

export async function getRecipe(id: number): Promise<(Recipe & { ingredients: RecipeIngredient[] }) | null> {
  await connection();
  const recipe = db.prepare("SELECT * FROM recipes WHERE id = ?").get(id) as Recipe | undefined;
  if (!recipe) return null;
  const ingredients = db
    .prepare("SELECT id, position, raw, quantity, unit, name, note FROM recipe_ingredients WHERE recipe_id = ? ORDER BY position")
    .all(id) as RecipeIngredient[];
  return { ...recipe, ingredients };
}

export async function listFacets(): Promise<{ cuisines: string[]; tags: string[]; categories: string[] }> {
  await connection();
  const rows = db.prepare("SELECT cuisine, category, tags FROM recipes").all() as Pick<Recipe, "cuisine" | "category" | "tags">[];
  const cuisines = new Map<string, string>();
  const tags = new Set<string>();
  const categories = new Set<string>();
  for (const r of rows) {
    if (r.cuisine) cuisines.set(r.cuisine.toLowerCase(), r.cuisine);
    if (r.category) categories.add(r.category);
    splitTags(r.tags).forEach((t) => tags.add(t));
  }
  return {
    cuisines: [...cuisines.values()].sort(),
    tags: [...tags].sort(),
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
  return db
    .prepare("SELECT id, title, category, cuisine, servings FROM recipes ORDER BY favorite DESC, title COLLATE NOCASE")
    .all() as RecipeOption[];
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
  return db
    .prepare(
      `SELECT m.id, m.date, m.slot, m.recipe_id, m.custom_title, m.servings,
              COALESCE(r.title, m.custom_title, 'Untitled') AS title,
              r.image_url, r.servings AS recipe_servings
       FROM meal_plan m LEFT JOIN recipes r ON r.id = m.recipe_id
       WHERE m.date BETWEEN ? AND ?
       ORDER BY m.date, m.id`,
    )
    .all(start, end) as PlannedMeal[];
}

function plannedIngredientInputs(start: string, end: string): AggregateInput[] {
  const rows = db
    .prepare(
      `SELECT i.name, i.quantity, i.unit, r.title, r.servings AS recipe_servings, m.servings
       FROM meal_plan m
       JOIN recipes r ON r.id = m.recipe_id
       JOIN recipe_ingredients i ON i.recipe_id = r.id
       WHERE m.date BETWEEN ? AND ?`,
    )
    .all(start, end) as {
    name: string;
    quantity: number | null;
    unit: string | null;
    title: string;
    recipe_servings: number | null;
    servings: number | null;
  }[];
  const planned: AggregateInput[] = rows.map((r) => ({
    name: r.name,
    quantity: r.quantity,
    unit: r.unit,
    source: r.title,
    factor: r.servings && r.recipe_servings ? r.servings / r.recipe_servings : 1,
  }));
  // Staples marked as running low go on every new list.
  const low = db.prepare("SELECT name FROM staples WHERE low = 1").all() as { name: string }[];
  return [...planned, ...low.map((s) => ({ name: s.name, quantity: null, unit: null, source: "running low" }))];
}

function readStaples(): Staple[] {
  const rows = db.prepare("SELECT id, name, low FROM staples ORDER BY name").all() as { id: number; name: string; low: number }[];
  const covers = db.prepare("SELECT staple_id, name FROM staple_covers ORDER BY name").all() as { staple_id: number; name: string }[];
  return rows.map((r) => ({
    ...r,
    low: r.low === 1,
    covers: covers.filter((c) => c.staple_id === r.id).map((c) => c.name),
  }));
}

export async function getStaples(): Promise<Staple[]> {
  await connection();
  return readStaples();
}

export async function getPlannedShopping(start: string, end: string) {
  await connection();
  const items = aggregateIngredients(plannedIngredientInputs(start, end));
  const staples = readStaples();
  const meals = db
    .prepare(
      `SELECT COUNT(*) AS total, COUNT(recipe_id) AS with_recipe FROM meal_plan WHERE date BETWEEN ? AND ?`,
    )
    .get(start, end) as { total: number; with_recipe: number };
  return { items, meals, staples };
}

// Used by server actions (already inside a request), so no connection() needed.
export function plannedInputsForActions(start: string, end: string): AggregateInput[] {
  return plannedIngredientInputs(start, end);
}

// ---------- Shopping lists ----------

export interface ShoppingList {
  id: number;
  name: string;
  start_date: string | null;
  end_date: string | null;
  share_token: string;
  created_at: string;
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
  return db
    .prepare(
      `SELECT l.*, COUNT(i.id) AS item_count, COALESCE(SUM(i.checked), 0) AS checked_count
       FROM shopping_lists l LEFT JOIN shopping_items i ON i.list_id = l.id
       GROUP BY l.id ORDER BY l.created_at DESC, l.id DESC`,
    )
    .all() as (ShoppingList & { item_count: number; checked_count: number })[];
}

function itemsFor(listId: number): ShoppingItem[] {
  const rows = db
    .prepare("SELECT id, name, quantity, unit, aisle, sources, checked, keep, have FROM shopping_items WHERE list_id = ?")
    .all(listId) as (Omit<ShoppingItem, "sources" | "checked" | "keep" | "have"> & {
    sources: string;
    checked: number;
    keep: number;
    have: number;
  })[];
  return rows
    .map((r) => ({ ...r, sources: JSON.parse(r.sources) as string[], checked: r.checked === 1, keep: r.keep === 1, have: r.have === 1 }))
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

export async function getShoppingList(id: number) {
  await connection();
  const list = db.prepare("SELECT * FROM shopping_lists WHERE id = ?").get(id) as ShoppingList | undefined;
  return list ? { ...list, items: itemsFor(list.id), staples: readStaples() } : null;
}

export async function getSharedList(token: string) {
  await connection();
  const list = db.prepare("SELECT * FROM shopping_lists WHERE share_token = ?").get(token) as ShoppingList | undefined;
  return list ? { ...list, items: itemsFor(list.id), staples: readStaples() } : null;
}

export async function getDashboard(today: string, weekEnd: string) {
  await connection();
  const counts = db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM recipes) AS recipes,
              (SELECT COUNT(*) FROM shopping_lists) AS lists`,
    )
    .get() as { recipes: number; lists: number };
  return { counts, upcoming: await getPlan(today, weekEnd) };
}
