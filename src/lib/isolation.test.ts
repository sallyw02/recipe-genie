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
const alice = { recipe: 0, meal: 0, list: 0, item: 0, staple: 0 };

// Everything Alice owns, including rows reached through a parent.
async function aliceRows() {
  const tables = {
    recipes: await sql`SELECT * FROM recipes WHERE user_id = ${ALICE} ORDER BY id`,
    ingredients: await sql`SELECT i.* FROM recipe_ingredients i JOIN recipes r ON r.id = i.recipe_id WHERE r.user_id = ${ALICE} ORDER BY i.id`,
    meals: await sql`SELECT * FROM meal_plan WHERE user_id = ${ALICE} ORDER BY id`,
    lists: await sql`SELECT * FROM shopping_lists WHERE user_id = ${ALICE} ORDER BY id`,
    items: await sql`SELECT i.* FROM shopping_items i JOIN shopping_lists l ON l.id = i.list_id WHERE l.user_id = ${ALICE} ORDER BY i.id`,
    staples: await sql`SELECT * FROM staples WHERE user_id = ${ALICE} ORDER BY id`,
    covers: await sql`SELECT c.* FROM staple_covers c JOIN staples s ON s.id = c.staple_id WHERE s.user_id = ${ALICE} ORDER BY c.id`,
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
  await actions.saveRecipe({}, form({ title: "Alice's soup", ingredients: "2 carrots\n1 onion", servings: 2 })).catch(ignoreRedirect);
  [{ id: alice.recipe }] = await sql`SELECT id FROM recipes`;
  await actions.addMeal({}, form({ date: DATE, slot: "dinner", recipe_id: alice.recipe }));
  [{ id: alice.meal }] = await sql`SELECT id FROM meal_plan`;
  await actions.addStaples(form({ names: "salt" }));
  await actions.addStapleCover(form({ staple: "salt", cover: "sea salt" }));
  [{ id: alice.staple }] = await sql`SELECT id FROM staples`;
  await actions.createListFromPlan(form({ start: DATE, end: DATE })).catch(ignoreRedirect);
  [{ id: alice.list }] = await sql`SELECT id FROM shopping_lists`;
  [{ id: alice.item }] = await sql`SELECT id FROM shopping_items ORDER BY id`;
  await actions.setStapleLow(form({ id: alice.staple, low: "true" }));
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
    expect((await data.getRecipe(alice.recipe))?.ingredients).toHaveLength(2);
    expect((await data.getShoppingList(alice.list))?.items.length).toBeGreaterThan(0);
  });

  it("shows another user nothing", async () => {
    session.userId = BEN;
    expect(await data.listRecipes()).toEqual([]);
    expect(await data.listRecipes({ q: "soup" })).toEqual([]);
    expect(await data.getRecipe(alice.recipe)).toBeNull();
    expect((await data.listFacets()).tags).toEqual([]);
    expect(await data.listRecipeOptions()).toEqual([]);
    expect(await data.getPlan(DATE, DATE)).toEqual([]);
    expect(await data.plannedIngredientInputs(DATE, DATE)).toEqual([]);
    expect(await data.getStaples()).toEqual([]);
    expect(await data.getPlannedShopping(DATE, DATE)).toMatchObject({ items: [], staples: [], meals: { total: 0 } });
    expect(await data.listShoppingLists()).toEqual([]);
    expect(await data.getShoppingList(alice.list)).toBeNull();
    expect(await data.getDashboard(DATE, DATE)).toMatchObject({ counts: { recipes: 0, lists: 0 }, upcoming: [] });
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
    await actions.alwaysHaveItem(form(item));
    await actions.removeItem(form(item));
    await actions.clearChecked(form(list));
    await actions.renameList(form({ ...list, name: "Hacked" }));
    await actions.deleteList(form(list)).catch(ignoreRedirect);
    await actions.removeStaple(form({ id: alice.staple }));
    await actions.setStapleLow(form({ id: alice.staple, low: "false" }));
    await actions.removeStapleCover(form({ staple_id: alice.staple, cover: "sea salt" }));
    await actions.addStapleCover(form({ staple: "salt", cover: "hacked" }));
    await actions.undoPreviewChange({ kind: "cover", staple: "salt", cover: "sea salt" });
    await actions.undoPreviewChange({ kind: "staple", name: "salt", created: true, wasLow: false });
    await actions.undoPreviewChange({ kind: "staple", name: "salt", created: false, wasLow: false });
    await actions.coverFromPreview("salt", "hacked");

    expect(await aliceRows()).toEqual(before);
  });

  it("copies only your own week", async () => {
    session.userId = BEN;
    await actions.copyWeek(form({ from: DATE, to: "2026-11-16" }));
    expect(await sql`SELECT 1 FROM meal_plan WHERE user_id = ${BEN}`).toHaveLength(0);
  });

  it("lets two people keep the same staple, and restocking only touches your own", async () => {
    const before = await aliceRows();
    session.userId = BEN;
    await actions.addStaples(form({ names: "salt" }));
    const [{ id: benStaple }] = await data.getStaples();
    await actions.setStapleLow(form({ id: benStaple, low: "true" }));

    await actions.addItemToList(form({ list_id: 0, text: "x" })); // No list: nothing happens.
    await actions.createListFromPlan(form({ start: DATE, end: DATE })).catch(ignoreRedirect);
    const [benList] = await data.listShoppingLists();
    const shopping = await data.getShoppingList(benList.id);
    const salt = shopping?.items.find((i) => i.name === "salt");
    await actions.setItemChecked(form({ list_id: benList.id, item_id: salt!.id, checked: "true" }));

    expect((await data.getStaples())[0].low).toBe(false);
    expect(await aliceRows()).toEqual(before);
  });

  it("deletes a user's rows along with their account", async () => {
    await db.exec(`DELETE FROM auth.users WHERE id = '${BEN}'`);
    expect(await sql`SELECT 1 FROM staples WHERE user_id = ${BEN}`).toHaveLength(0);
    expect(await sql`SELECT 1 FROM shopping_lists WHERE user_id = ${BEN}`).toHaveLength(0);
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

describe("signed-out visitors", () => {
  const SIGNED_OUT_ACTIONS = ["logIn", "signUp", "logOut", "requestPasswordReset"];
  const PUBLIC_READS = ["getToday", "splitTags"];

  it("are turned away by every action", async () => {
    session.userId = null;
    const names = Object.keys(actions).filter((name) => !SIGNED_OUT_ACTIONS.includes(name));
    expect(names.length).toBeGreaterThan(20);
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
