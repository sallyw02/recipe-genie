// Runs the real reads and writes against a throwaway Postgres in memory, built from the
// real migrations, and proves that one user can't reach another's data.
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BEN = "00000000-0000-4000-8000-00000000000b";

const session = vi.hoisted(() => ({
  userId: null as string | null,
  resetLink: false,
  updateUser: (() => Promise.resolve({ error: null })) as (change: { password: string }) => Promise<{ error: null }>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ has: () => session.resetLink, delete: () => {} }),
}));
const ai = vi.hoisted(() => ({ configured: true, fail: false, empty: false }));
const ORGANIZED = { title: "Soup", description: "", ingredients: ["2 carrots"], steps: ["Simmer"], notes: [], servings: null, prepMinutes: null, cookMinutes: null };
vi.mock("./ai", () => ({
  aiConfigured: () => ai.configured,
  organizeRecipeText: async () => {
    if (ai.fail) throw new Error("overloaded");
    return ai.empty ? null : ORGANIZED;
  },
}));
const site = vi.hoisted(() => ({ html: "", fail: false, opened: [] as string[] }));
vi.mock("./fetch-page", () => ({
  fetchRecipePage: async (url: string) => {
    site.opened.push(url);
    if (site.fail) throw new Error("The site responded with 403.");
    return site.html;
  },
}));
vi.mock("./supabase", () => ({ supabaseServer: async () => ({ auth: { updateUser: session.updateUser } }) }));
vi.mock("./session", () => ({
  requireUserId: async () => {
    if (!session.userId) throw new Error("REDIRECT /login");
    return session.userId;
  },
  requireUser: async () => {
    if (!session.userId) throw new Error("REDIRECT /login");
    return { id: session.userId, email: "cook@example.com" };
  },
}));

const form = (fields: Record<string, string | number>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, String(value));
  return fd;
};

// Actions that finish with redirect() throw in this test, which still leaves their writes done.
const ignoreRedirect = (e: Error) => {
  if (!e.message.startsWith("REDIRECT")) throw e;
};

const DATE = "2026-11-09";

let db: PGlite;
let server: PGLiteSocketServer;
let sql: typeof import("./db").sql;
let actions: typeof import("./actions");
let data: typeof import("./data");
const alice = { recipe: 0, meal: 0, list: 0, item: 0 };

// Everything Alice owns, including rows reached through a parent.
async function aliceRows() {
  const tables = {
    recipes: await sql`SELECT * FROM recipes WHERE user_id = ${ALICE} ORDER BY id`,
    ingredients: await sql`SELECT i.* FROM recipe_ingredients i JOIN recipes r ON r.id = i.recipe_id WHERE r.user_id = ${ALICE} ORDER BY i.id`,
    meals: await sql`SELECT * FROM meal_plan WHERE user_id = ${ALICE} ORDER BY id`,
    lists: await sql`SELECT * FROM shopping_lists WHERE user_id = ${ALICE} ORDER BY id`,
    items: await sql`SELECT i.* FROM shopping_items i JOIN shopping_lists l ON l.id = i.list_id WHERE l.user_id = ${ALICE} ORDER BY i.id`,
  };
  return JSON.parse(JSON.stringify(tables));
}

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id UUID PRIMARY KEY);
    CREATE TABLE schema_migrations (name TEXT PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${ALICE}'), ('${BEN}');
  `);
  const dir = path.join(process.cwd(), "db", "migrations");
  for (const file of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(path.join(dir, file), "utf8"));

  server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  const address = server.getServerConn();
  vi.stubEnv("DATABASE_URL", `postgres://postgres:postgres@${address}/postgres`);

  ({ sql } = await import("./db"));
  actions = await import("./actions");
  data = await import("./data");

  session.userId = ALICE;
  await actions.saveRecipe({}, form({ title: "Alice's soup", cuisine: "French", ingredients: "2 carrots\n1 onion\nsalt to taste", servings: 2 })).catch(ignoreRedirect);
  [{ id: alice.recipe }] = await sql`SELECT id FROM recipes`;
  await actions.addMeal({}, form({ date: DATE, slot: "dinner", recipe_id: alice.recipe }));
  [{ id: alice.meal }] = await sql`SELECT id FROM meal_plan`;
  await actions.createListFromPlan(form({ start: DATE, end: DATE })).catch(ignoreRedirect);
  [{ id: alice.list }] = await sql`SELECT id FROM shopping_lists`;
  [{ id: alice.item }] = await sql`SELECT id FROM shopping_items ORDER BY id`;
}, 30000);

afterAll(async () => {
  await sql?.end();
  await server?.stop();
  await db?.close();
});

describe("private data", () => {
  it("gives the owner their own data", async () => {
    session.userId = ALICE;
    expect(await data.listRecipes()).toHaveLength(1);
    expect((await data.getRecipe(alice.recipe))?.ingredients).toHaveLength(3);
    expect((await data.getShoppingList(alice.list))?.items.length).toBeGreaterThan(0);
    expect(await data.getDashboard(DATE, DATE, DATE)).toMatchObject({ planned: { thisWeek: 1, nextWeek: 0, later: 0 } });
    expect(await data.getDashboard(DATE, DATE, "2026-11-02")).toMatchObject({ planned: { thisWeek: 0, nextWeek: 1, later: 0 } });
    expect(await data.getDashboard(DATE, DATE, "2026-10-26")).toMatchObject({ planned: { thisWeek: 0, nextWeek: 0, later: 1 } });
    expect(await data.getListCovering(DATE, DATE)).toMatchObject({ id: alice.list });
    expect(await data.getListCovering(DATE, "2026-11-10")).toBeNull();
  });

  it("shows another user nothing", async () => {
    session.userId = BEN;
    expect(await data.listRecipes()).toEqual([]);
    expect(await data.listRecipes({ q: "soup" })).toEqual([]);
    expect(await data.getRecipe(alice.recipe)).toBeNull();
    expect((await data.listFacets()).cuisines).toEqual([]);
    expect(await data.listRecipeOptions()).toEqual([]);
    expect(await data.getPlan(DATE, DATE)).toEqual([]);
    expect(await data.plannedIngredientInputs(DATE, DATE)).toEqual([]);
    expect(await data.getPlannedShopping(DATE, DATE)).toMatchObject({ items: [], meals: { total: 0 } });
    expect(await data.listShoppingLists()).toEqual([]);
    expect(await data.getShoppingList(alice.list)).toBeNull();
    expect(await data.getDashboard(DATE, DATE, DATE)).toMatchObject({ counts: { recipes: 0, lists: 0 }, planned: { thisWeek: 0, nextWeek: 0, later: 0 }, upcoming: [] });
    expect(await data.getListCovering(DATE, DATE)).toBeNull();
  });

  it("stops another user changing anything, even with the right IDs", async () => {
    const before = await aliceRows();
    session.userId = BEN;
    const list = { list_id: alice.list };
    const item = { list_id: alice.list, item_id: alice.item };

    expect(await actions.saveRecipe({}, form({ id: alice.recipe, title: "Hacked" }))).toEqual({ error: "That recipe no longer exists." });
    expect(await actions.addMeal({}, form({ date: DATE, slot: "dinner", recipe_id: alice.recipe }))).toEqual({ error: "Recipe not found." });
    await actions.deleteRecipe(form({ id: alice.recipe })).catch(ignoreRedirect);
    await actions.toggleFavorite(form({ id: alice.recipe }));
    await actions.removeMeal(form({ id: alice.meal }));
    await actions.addRecipeToList(form({ recipe_id: alice.recipe, list_id: alice.list })).catch(ignoreRedirect);
    await actions.addItemToList(form({ ...list, text: "1 hacked item" }));
    await actions.setItemChecked(form({ ...item, checked: "true" }));
    await actions.updateItem(form({ ...item, text: "hacked" }));
    await actions.setItemKeep(form({ ...item, keep: "true" }));
    await actions.removeItem(form(item));
    await actions.clearChecked(form(list));
    await actions.renameList(form({ ...list, name: "Hacked" }));
    await actions.deleteList(form(list)).catch(ignoreRedirect);

    expect(await aliceRows()).toEqual(before);
  });

  it("copies only your own week", async () => {
    session.userId = BEN;
    await actions.copyWeek(form({ from: DATE, to: "2026-11-16" }));
    expect(await sql`SELECT 1 FROM meal_plan WHERE user_id = ${BEN}`).toHaveLength(0);
  });

  it("saves added-back staples and have-it items on the new list", async () => {
    session.userId = ALICE;
    await actions.createListFromPlan(form({ start: DATE, end: DATE, keep: "salt", have: "carrot" })).catch(ignoreRedirect);
    const [newest] = await data.listShoppingLists();
    const items = (await data.getShoppingList(newest.id))?.items ?? [];
    expect(items.find((i) => i.name === "salt")).toMatchObject({ keep: true, have: false });
    expect(items.find((i) => i.name === "carrot")).toMatchObject({ keep: false, have: true });
    expect(items.find((i) => i.name === "onion")).toMatchObject({ keep: false, have: false });
    expect(await data.getListCovering(DATE, DATE)).toMatchObject({ id: newest.id });
  });

  it("keeps staples you type or edit into a list on that list", async () => {
    session.userId = ALICE;
    const [newest] = await data.listShoppingLists();
    await actions.addItemToList(form({ list_id: newest.id, text: "1 bottle soy sauce" }));
    const before = (await data.getShoppingList(newest.id))?.items ?? [];
    expect(before.find((i) => i.name === "soy sauce")).toMatchObject({ keep: true });

    const onion = before.find((i) => i.name === "onion")!;
    await actions.updateItem(form({ list_id: newest.id, item_id: onion.id, text: "1 cup water" }));
    const after = (await data.getShoppingList(newest.id))?.items ?? [];
    expect(after.find((i) => i.id === onion.id)).toMatchObject({ name: "water", keep: true });
  });

  it("counts AI imports against each person's own daily limit", async () => {
    const organize = () => actions.organizeRecipe(form({ text: "Soup: 2 carrots, simmer" }));
    session.userId = ALICE;
    for (let i = 0; i < 30; i++) expect(await organize()).toEqual({ recipe: ORGANIZED });
    expect(await organize()).toMatchObject({ fallback: expect.stringContaining("30 recipes") });

    session.userId = BEN;
    expect(await organize()).toEqual({ recipe: ORGANIZED });
    expect(await sql`SELECT user_id, count FROM ai_import_usage ORDER BY count`).toEqual([
      { user_id: BEN, count: 1 },
      { user_id: ALICE, count: 30 },
    ]);
  });

  it("falls back without counting when AI isn't set up", async () => {
    session.userId = BEN;
    const counts = () => sql`SELECT count FROM ai_import_usage WHERE user_id = ${BEN}`;
    const before = await counts();
    ai.configured = false;
    expect(await actions.organizeRecipe(form({ text: "Soup" }))).toMatchObject({ fallback: expect.stringContaining("isn't set up") });
    ai.configured = true;
    expect(await counts()).toEqual(before);
  });

  it("falls back to headings without counting when the AI call fails", async () => {
    session.userId = BEN;
    const counts = () => sql`SELECT count FROM ai_import_usage WHERE user_id = ${BEN}`;
    const before = await counts();
    ai.fail = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await actions.organizeRecipe(form({ text: "Soup" }))).toMatchObject({ fallback: expect.stringContaining("isn't working") });
    } finally {
      error.mockRestore();
      ai.fail = false;
    }
    ai.empty = true;
    try {
      expect(await actions.organizeRecipe(form({ text: "Just vibes" }))).toMatchObject({ fallback: expect.stringContaining("couldn't find") });
    } finally {
      ai.empty = false;
    }
    expect(await counts()).toEqual(before);
  });

  it("lets a failed call through even at the daily limit's edge", async () => {
    session.userId = ALICE;
    await sql`UPDATE ai_import_usage SET count = 29 WHERE user_id = ${ALICE}`;
    ai.empty = true;
    try {
      await actions.organizeRecipe(form({ text: "Just vibes" }));
    } finally {
      ai.empty = false;
    }
    expect(await actions.organizeRecipe(form({ text: "Soup" }))).toEqual({ recipe: ORGANIZED });
    expect(await sql`SELECT count FROM ai_import_usage WHERE user_id = ${ALICE}`).toEqual([{ count: 30 }]);
  });

  it("deletes a user's rows along with their account", async () => {
    session.userId = BEN;
    await actions.createListFromPlan(form({ start: DATE, end: DATE })).catch(ignoreRedirect);
    expect(await sql`SELECT 1 FROM shopping_lists WHERE user_id = ${BEN}`).toHaveLength(1);
    await db.exec(`DELETE FROM auth.users WHERE id = '${BEN}'`);
    expect(await sql`SELECT 1 FROM shopping_lists WHERE user_id = ${BEN}`).toHaveLength(0);
  });
});

describe("adding a new dish from the planner", () => {
  const DAY = "2026-12-01";

  it("saves it as a recipe and plans it, so its ingredients reach the shopping list", async () => {
    session.userId = ALICE;
    const result = await actions.addMeal({}, form({ date: DAY, slot: "lunch", title: "Tomato eggs", ingredients: "3 eggs\n2 tomatoes", servings: 2 }));
    expect(result).toEqual({});

    const [recipe] = await sql`SELECT id, title, servings FROM recipes WHERE user_id = ${ALICE} AND title = 'Tomato eggs'`;
    expect(recipe.servings).toBe(2);
    const [meal] = await sql`SELECT recipe_id, custom_title FROM meal_plan WHERE user_id = ${ALICE} AND date = ${DAY}`;
    expect(meal).toEqual({ recipe_id: recipe.id, custom_title: null });

    const names = (await data.plannedIngredientInputs(DAY, DAY)).map((i) => i.name).sort();
    expect(names).toEqual(["eggs", "tomatoes"]);
  });

  it("needs ingredients, and a name, before saving anything", async () => {
    session.userId = ALICE;
    const before = await sql`SELECT COUNT(*)::int AS n FROM recipes WHERE user_id = ${ALICE}`;
    expect(await actions.addMeal({}, form({ date: DAY, slot: "dinner", title: "Leftovers" }))).toEqual({ error: "Add at least one ingredient." });
    expect(await actions.addMeal({}, form({ date: DAY, slot: "dinner", ingredients: "1 onion" }))).toEqual({ error: "Choose a recipe or name a new one." });
    expect(await sql`SELECT COUNT(*)::int AS n FROM recipes WHERE user_id = ${ALICE}`).toEqual(before);
    expect(await sql`SELECT 1 FROM meal_plan WHERE user_id = ${ALICE} AND slot = 'dinner' AND date = ${DAY}`).toHaveLength(0);
  });
});

describe("changing a password", () => {
  const change = () => actions.updatePassword({}, form({ password: "new-password", confirm: "new-password" }));

  it("needs a reset link, not just a signed-in session", async () => {
    const updateUser = vi.spyOn(session, "updateUser");
    session.userId = ALICE;
    session.resetLink = false;
    await expect(change()).resolves.toMatchObject({ error: expect.stringContaining("reset link") });
    expect(updateUser).not.toHaveBeenCalled();

    session.resetLink = true;
    await expect(change()).rejects.toThrow("REDIRECT /");
    expect(updateUser).toHaveBeenCalledWith({ password: "new-password" });
  });
});

describe("saving a recipe", () => {
  it("saves listed cuisines in the list's spelling and leaves an older recipe's own cuisine alone", async () => {
    session.userId = ALICE;
    const save = (cuisine: string) =>
      actions.saveRecipe({}, form({ id: alice.recipe, title: "Alice's soup", cuisine, ingredients: "2 carrots" })).catch(ignoreRedirect);
    const cuisineNow = async () => (await data.getRecipe(alice.recipe))?.cuisine;
    await save("italian");
    expect(await cuisineNow()).toBe("Italian");
    await sql`UPDATE recipes SET cuisine = 'Asian' WHERE id = ${alice.recipe}`;
    await save("Asian");
    expect(await cuisineNow()).toBe("Asian");
    await save("");
    expect(await cuisineNow()).toBe("");
    await save("French");
  });

  it("never gives a new recipe a cuisine off the list", async () => {
    session.userId = ALICE;
    await actions.saveRecipe({}, form({ title: "Typed in", cuisine: "Sichuan", ingredients: "1 egg" })).catch(ignoreRedirect);
    const [row] = await sql`SELECT id, cuisine FROM recipes WHERE user_id = ${ALICE} AND title = 'Typed in'`;
    expect(row.cuisine).toBe("");
    await sql`DELETE FROM recipes WHERE id = ${row.id}`;
  });

  it("leaves tags saved before they were taken off the form", async () => {
    session.userId = ALICE;
    await sql`UPDATE recipes SET tags = 'weeknight' WHERE id = ${alice.recipe}`;
    await actions.saveRecipe({}, form({ id: alice.recipe, title: "Alice's soup", cuisine: "French", ingredients: "2 carrots" })).catch(ignoreRedirect);
    const [{ tags }] = await sql`SELECT tags FROM recipes WHERE id = ${alice.recipe}`;
    expect(tags).toBe("weeknight");
  });

  it("saves picked emoji, or emoji from the title when none are picked", async () => {
    session.userId = ALICE;
    const save = (emoji: string, category = "") =>
      actions.saveRecipe({}, form({ id: alice.recipe, title: "Alice's soup", cuisine: "French", category, emoji, ingredients: "2 carrots" })).catch(ignoreRedirect);
    const emojiNow = async () => (await data.getRecipe(alice.recipe))?.emoji;
    await save("🥕 🧅");
    expect(await emojiNow()).toBe("🥕 🧅");
    await save("🚗 <b> 🥕");
    expect(await emojiNow()).toBe("🥕");
    await save("");
    expect(await emojiNow()).toBe("🍲");
    expect((await data.listRecipes())[0].emoji).toBe("🍲");
  });
});

describe("reading a recipe link", () => {
  const read = (url: string) => actions.readRecipeLink(form({ url }));
  const recipePage = `<script type="application/ld+json">${JSON.stringify({
    "@type": "Recipe",
    name: "Banana bread",
    image: "https://www.example.com/bread.jpg",
    recipeIngredient: ["3 bananas"],
    recipeInstructions: ["Bake"],
  })}</script>`;

  it("asks for the copied text without opening RedNote or Instagram", async () => {
    session.userId = ALICE;
    site.opened = [];
    expect(await read("http://xhslink.com/o/AbC123")).toEqual({ error: expect.stringContaining("copied text box") });
    expect(await read("https://www.instagram.com/p/abc/")).toEqual({ error: expect.stringContaining("copied text box") });
    expect(site.opened).toEqual([]);
  });

  it("turns away something that isn't a link", async () => {
    session.userId = ALICE;
    expect(await read("banana bread")).toEqual({ error: expect.stringContaining("full link") });
  });

  it("asks for the copied text when the site can't be opened", async () => {
    session.userId = ALICE;
    site.fail = true;
    try {
      expect(await read("https://www.example.com/bread")).toEqual({
        error: "Couldn't open that page. The site responded with 403. Copy the recipe's text and paste it into the copied text box.",
      });
    } finally {
      site.fail = false;
    }
  });

  it("returns the site's recipe for the AI and the rules' reading as a backup, saving nothing", async () => {
    session.userId = ALICE;
    site.html = recipePage;
    const before = await aliceRows();
    const res = await read("https://www.example.com/bread");
    expect(res.text).toContain("Banana bread\n\nIngredients:\n3 bananas");
    expect(res.rulesFound).toBe(true);
    expect(res.draft).toMatchObject({ title: "Banana bread", imageUrl: "https://www.example.com/bread.jpg" });
    expect(await aliceRows()).toEqual(before);
  });

  it("sends page text when there is no recipe data, and asks for the copied text when there is none", async () => {
    session.userId = ALICE;
    site.html = "<html><body><p>Mash 3 bananas and bake.</p></body></html>";
    expect(await read("https://www.example.com/bread")).toMatchObject({ text: "Mash 3 bananas and bake.", rulesFound: false });
    // A preview description split by headings is not recipe data, so it can't stand in for AI.
    site.html = `<html><head><meta property="og:description" content="Ingredients: 3 bananas Method: bake"></head><body>Banana bread</body></html>`;
    expect(await read("https://www.example.com/bread")).toMatchObject({ rulesFound: false });
    site.html = "<html><body></body></html>";
    expect(await read("https://www.example.com/bread")).toEqual({ error: expect.stringContaining("No recipe found") });
  });
});

describe("signed-out visitors", () => {
  const SIGNED_OUT_ACTIONS = ["logIn", "signUp", "logOut", "requestPasswordReset"];
  const PUBLIC_READS = ["getToday"];

  it("are turned away by every action", async () => {
    session.userId = null;
    const names = Object.keys(actions).filter((name) => !SIGNED_OUT_ACTIONS.includes(name));
    expect(names.length).toBeGreaterThan(15);
    for (const name of names) {
      const action = actions[name as keyof typeof actions] as (...args: unknown[]) => Promise<unknown>;
      await expect(action({}, form({})), name).rejects.toThrow("REDIRECT /login");
    }
  });

  it("are turned away by every read", async () => {
    session.userId = null;
    const names = Object.keys(data).filter((name) => !PUBLIC_READS.includes(name));
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) {
      const read = data[name as keyof typeof data] as (...args: unknown[]) => Promise<unknown>;
      await expect(read(alice.recipe, DATE), name).rejects.toThrow("REDIRECT /login");
    }
  });
});
