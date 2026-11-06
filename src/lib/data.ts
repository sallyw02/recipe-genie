import "server-only";
import { connection } from "next/server";
import { isRowId } from "./constants";
import { sql } from "./db";
import { todayISO } from "./dates";
import { aggregateIngredients, AISLES, type AggregateInput, type Aisle } from "./ingredients";
import type { Staple } from "./staples";

// Without connection() these reads would run once at build time and be baked into the
// prerendered page.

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
  const where = [];
  if (filters.q) {
    const q = `%${filters.q}%`;
    where.push(
      sql`(r.title ILIKE ${q} OR r.description ILIKE ${q} OR r.tags ILIKE ${q} OR r.cuisine ILIKE ${q}
        OR EXISTS (SELECT 1 FROM recipe_ingredients i WHERE i.recipe_id = r.id AND i.name ILIKE ${q}))`,
    );
  }
  if (filters.cuisine) where.push(sql`LOWER(r.cuisine) = LOWER(${filters.cuisine})`);
  if (filters.category) where.push(sql`r.category = ${filters.category}`);
  if (filters.tag) where.push(sql`(',' || REPLACE(r.tags, ', ', ',') || ',') ILIKE ${`%,${filters.tag},%`}`);
  if (filters.favorites) where.push(sql`r.favorite = 1`);
  const filter = where.reduce((acc, clause, i) => sql`${acc} ${i ? sql`AND` : sql`WHERE`} ${clause}`, sql``);

  return [
    ...(await sql<RecipeSummary[]>`
      SELECT r.id, r.title, r.image_url, r.cuisine, r.category, r.tags, r.servings, r.source_type,
             r.favorite, r.prep_minutes, r.cook_minutes,
             (SELECT COUNT(*)::int FROM recipe_ingredients i WHERE i.recipe_id = r.id) AS ingredient_count
      FROM recipes r
      ${filter}
      ORDER BY r.favorite DESC, r.updated_at DESC, r.id`),
  ];
}

export async function getRecipe(id: number): Promise<(Recipe & { ingredients: RecipeIngredient[] }) | null> {
  await connection();
  if (!isRowId(id)) return null;
  const [recipe] = await sql<Recipe[]>`SELECT * FROM recipes WHERE id = ${id}`;
  if (!recipe) return null;
  const ingredients = await sql<RecipeIngredient[]>`
    SELECT id, position, raw, quantity, unit, name, note FROM recipe_ingredients WHERE recipe_id = ${id} ORDER BY position`;
  return { ...recipe, ingredients: [...ingredients] };
}

export async function listFacets(): Promise<{ cuisines: string[]; tags: string[]; categories: string[] }> {
  await connection();
  const rows = await sql<Pick<Recipe, "cuisine" | "category" | "tags">[]>`SELECT cuisine, category, tags FROM recipes ORDER BY id`;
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
  return [...(await sql<RecipeOption[]>`SELECT id, title, category, cuisine, servings FROM recipes ORDER BY favorite DESC, LOWER(title)`)];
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
  return [
    ...(await sql<PlannedMeal[]>`
      SELECT m.id, m.date, m.slot, m.recipe_id, m.custom_title, m.servings,
             COALESCE(r.title, m.custom_title, 'Untitled') AS title,
             r.image_url, r.servings AS recipe_servings
      FROM meal_plan m LEFT JOIN recipes r ON r.id = m.recipe_id
      WHERE m.date BETWEEN ${start} AND ${end}
      ORDER BY m.date, m.id`),
  ];
}

async function plannedIngredientInputs(start: string, end: string): Promise<AggregateInput[]> {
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
    WHERE m.date BETWEEN ${start} AND ${end}
    ORDER BY m.id, i.position`;
  const planned: AggregateInput[] = rows.map((r) => ({
    name: r.name,
    quantity: r.quantity,
    unit: r.unit,
    source: r.title,
    factor: r.servings && r.recipe_servings ? r.servings / r.recipe_servings : 1,
  }));
  // Staples marked as running low go on every new list.
  const low = await sql<{ name: string }[]>`SELECT name FROM staples WHERE low = 1 ORDER BY id`;
  return [...planned, ...low.map((s) => ({ name: s.name, quantity: null, unit: null, source: "running low" }))];
}

async function readStaples(): Promise<Staple[]> {
  const rows = await sql<{ id: number; name: string; low: number }[]>`SELECT id, name, low FROM staples ORDER BY name COLLATE "C"`;
  const covers = await sql<{ staple_id: number; name: string }[]>`SELECT staple_id, name FROM staple_covers ORDER BY name COLLATE "C"`;
  return rows.map((r) => ({
    ...r,
    low: r.low === 1,
    covers: covers.filter((c) => c.staple_id === r.id).map((c) => c.name),
  }));
}

export async function getStaples(): Promise<Staple[]> {
  await connection();
  return await readStaples();
}

export async function getPlannedShopping(start: string, end: string) {
  await connection();
  const items = aggregateIngredients(await plannedIngredientInputs(start, end));
  const staples = await readStaples();
  const [meals] = await sql<{ total: number; with_recipe: number }[]>`
    SELECT COUNT(*)::int AS total, COUNT(recipe_id)::int AS with_recipe FROM meal_plan WHERE date BETWEEN ${start} AND ${end}`;
  return { items, meals, staples };
}

// Used by server actions (already inside a request), so no connection() needed.
export async function plannedInputsForActions(start: string, end: string): Promise<AggregateInput[]> {
  return plannedIngredientInputs(start, end);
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
  return [
    ...(await sql<(ShoppingList & { item_count: number; checked_count: number })[]>`
      SELECT l.*, COUNT(i.id)::int AS item_count, COALESCE(SUM(i.checked), 0)::int AS checked_count
      FROM shopping_lists l LEFT JOIN shopping_items i ON i.list_id = l.id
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
  >`SELECT id, name, quantity, unit, aisle, sources, checked, keep, have FROM shopping_items WHERE list_id = ${listId}`;
  return rows
    .map((r) => ({ ...r, sources: JSON.parse(r.sources) as string[], checked: r.checked === 1, keep: r.keep === 1, have: r.have === 1 }))
    .sort((a, b) => AISLES.indexOf(a.aisle) - AISLES.indexOf(b.aisle) || a.name.localeCompare(b.name));
}

export async function getShoppingList(id: number) {
  await connection();
  if (!isRowId(id)) return null;
  const [list] = await sql<ShoppingList[]>`SELECT * FROM shopping_lists WHERE id = ${id}`;
  return list ? { ...list, items: await itemsFor(list.id), staples: await readStaples() } : null;
}

export async function getDashboard(today: string, weekEnd: string) {
  await connection();
  const [counts] = await sql<{ recipes: number; lists: number }[]>`
    SELECT (SELECT COUNT(*)::int FROM recipes) AS recipes,
           (SELECT COUNT(*)::int FROM shopping_lists) AS lists`;
  return { counts, upcoming: await getPlan(today, weekEnd) };
}
