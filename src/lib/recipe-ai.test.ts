import { describe, expect, it } from "vitest";
import { parseIngredientLine } from "./ingredients";
import { parseOrganizedRecipe, RECIPE_SCHEMA, recipeTextForAi } from "./recipe-ai";

const reply = (fields: Record<string, unknown>) =>
  JSON.stringify({
    title: "",
    description: "",
    ingredients: [],
    steps: [],
    notes: [],
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    category: "",
    cuisine: "",
    ...fields,
  });

describe("parseOrganizedRecipe", () => {
  it("reads a well-formed reply", () => {
    const r = parseOrganizedRecipe(
      reply({
        title: "Garlic pork ribs",
        ingredients: ["500 g pork ribs", "2 tbsp light soy sauce", "salt to taste"],
        steps: ["Blanch the ribs", "Braise with soy sauce for 20 minutes"],
        notes: ["Chicken wings work too"],
        servings: 2,
        cookMinutes: 30,
        category: "main",
        cuisine: "Chinese",
      }),
    );
    expect(r).toEqual({
      title: "Garlic pork ribs",
      description: "",
      ingredients: ["500 g pork ribs", "2 tbsp light soy sauce", "salt to taste"],
      steps: ["Blanch the ribs", "Braise with soy sauce for 20 minutes"],
      notes: ["Chicken wings work too"],
      servings: 2,
      prepMinutes: null,
      cookMinutes: 30,
      category: "main",
      cuisine: "Chinese",
    });
  });

  it("gives ingredient lines the shopping list parser can read", () => {
    const r = parseOrganizedRecipe(reply({ ingredients: ["200 g pork belly", "2 tbsp light soy sauce"], steps: ["Cook"] }));
    expect(r?.ingredients.map((line) => parseIngredientLine(line))).toMatchObject([
      { quantity: 200, unit: "g", name: "pork belly" },
      { quantity: 2, unit: "tbsp", name: "light soy sauce" },
    ]);
  });

  it("drops blank lines, extra spaces and null characters", () => {
    const r = parseOrganizedRecipe(reply({ title: "  Garlic\u0000 noodles ", ingredients: ["", "  4 cloves   garlic ", 7], steps: ["Boil"] }));
    expect(r?.title).toBe("Garlic noodles");
    expect(r?.ingredients).toEqual(["4 cloves garlic"]);
  });

  it("blanks a Type or Cuisine that isn't on the app's lists", () => {
    const r = parseOrganizedRecipe(reply({ steps: ["Cook"], category: "entree", cuisine: "Sichuan" }));
    expect(r).toMatchObject({ category: "", cuisine: "" });
  });

  it("keeps only sensible whole numbers for servings and times", () => {
    const r = parseOrganizedRecipe(reply({ steps: ["Bake"], servings: 2.5, prepMinutes: -5, cookMinutes: 100000 }));
    expect(r).toMatchObject({ servings: null, prepMinutes: null, cookMinutes: null });
  });

  it("returns null when there is no recipe or the reply is broken", () => {
    expect(parseOrganizedRecipe(reply({ title: "Just vibes" }))).toBeNull();
    expect(parseOrganizedRecipe("not json")).toBeNull();
    expect(parseOrganizedRecipe("[]")).toBeNull();
    expect(parseOrganizedRecipe("null")).toBeNull();
  });
});

describe("recipeTextForAi", () => {
  it("joins the form's fields under headings and skips empty ones", () => {
    const text = recipeTextForAi({
      title: "Garlic noodles",
      description: "",
      ingredients: "200g noodles, 4 cloves garlic",
      instructions: "Boil noodles then fry garlic",
      notes: "  ",
    });
    expect(text).toBe("Garlic noodles\n\nIngredients:\n200g noodles, 4 cloves garlic\n\nSteps:\nBoil noodles then fry garlic");
  });

  it("returns nothing for an empty form", () => {
    expect(recipeTextForAi({ title: "", description: "", ingredients: "", instructions: "", notes: "" })).toBe("");
  });
});

describe("RECIPE_SCHEMA", () => {
  it("requires every field it lists, as structured outputs expect", () => {
    expect([...RECIPE_SCHEMA.required].sort()).toEqual(Object.keys(RECIPE_SCHEMA.properties).sort());
  });
});
