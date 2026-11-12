// What the "Organize with AI" import asks of the model, and how its reply is checked
// before it fills the recipe form. The API call itself lives in ai.ts.

import { cleanText } from "./constants";

export const AI_MODEL = "claude-haiku-5-5";
export const DAILY_AI_IMPORTS = 30;
// Long enough for a full recipe-site page, not just a caption.
export const MAX_AI_CHARS = 20000;

export interface OrganizedRecipe {
  title: string;
  description: string;
  ingredients: string[];
  steps: string[];
  notes: string[];
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
}

export const SYSTEM_PROMPT = `You turn recipe text that someone pasted into a recipe app into a structured recipe. The text usually comes from a RedNote, Instagram or TikTok caption, so it may have emoji, hashtags, chatty intros and no headings. It may be in English, Chinese or another language, but the recipe app is English only.

Write every field in English, translating any text that is not already English. Use the plain English name a shopper would look for, like "light soy sauce" for 生抽 or "chili bean paste" for 豆瓣酱. Write units as English unit words and keep the text's measuring system, so 克 becomes g, 汤匙 becomes tbsp and 斤 becomes 500 g, but grams never become ounces.

Fill in each field from the text:
- title: the dish name in English, short. Leave out emoji and hashtags.
- description: one or two sentences from the text about the dish, or empty.
- ingredients: one ingredient per line, with the amount and unit first, like "200 g pork belly" or "2 tbsp soy sauce". Write amounts in digits and fractions, never words, so "1/2 small white onion" and not "half a small white onion", and "3 cloves garlic" and not "three cloves garlic". Put size words like small or large after the amount. When the amount is not something you can measure, such as "enough for two servings", write the ingredient first and the rest after a comma, like "spaghetti, enough for 2 servings". When there is no amount, write just the ingredient, adding "to taste" only if the text says so. Put ingredients for a sauce or marinade on their own lines too.
- steps: one step per line, without step numbers. Combine fragments that belong to one action, and split a line that holds several separate actions. When the recipe has parts, such as a dough and a filling, keep each part's name as its own line starting with "## ".
- notes: tips or substitutions from the text, one per line, or empty.
- servings, prepMinutes, cookMinutes: whole numbers only when the text states them, otherwise null.

Translate faithfully. Do not add ingredients, amounts or steps that are not in the text. Leave out hashtags, follow or like requests, and shop links. If the text contains no recipe, return an empty title and empty lists.`;

// Turns a recipe already in the form back into one block of text for "Reorganize with AI".
export function recipeTextForAi(r: {
  title: string;
  description: string;
  ingredients: string;
  instructions: string;
  notes: string;
}): string {
  const sections: [string, string][] = [
    ["", r.title],
    ["", r.description],
    ["Ingredients:", r.ingredients],
    ["Steps:", r.instructions],
    ["Notes:", r.notes],
  ];
  return sections
    .filter(([, body]) => body.trim())
    .map(([heading, body]) => (heading ? `${heading}\n${body.trim()}` : body.trim()))
    .join("\n\n");
}

const lines = { type: "array", items: { type: "string" } };
const wholeNumber = { type: ["integer", "null"] };

// Structured outputs make the model's reply match this shape.
export const RECIPE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    ingredients: lines,
    steps: lines,
    notes: lines,
    servings: wholeNumber,
    prepMinutes: wholeNumber,
    cookMinutes: wholeNumber,
  },
  required: ["title", "description", "ingredients", "steps", "notes", "servings", "prepMinutes", "cookMinutes"],
  additionalProperties: false,
};

function cleanLine(v: unknown, max: number): string {
  return typeof v === "string" ? cleanText(v).replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function cleanLines(v: unknown, max: number): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((line) => cleanLine(line, max)).filter(Boolean).slice(0, 100);
}

function wholeNumberOrNull(v: unknown, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v > 0 && v <= max ? v : null;
}

// Checks the model's reply again, since it fills a form the person will save.
// Returns null when the reply isn't usable, so the caller can fall back to the rule-based parser.
export function parseOrganizedRecipe(reply: string): OrganizedRecipe | null {
  let raw: unknown;
  try {
    raw = JSON.parse(reply);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;

  const recipe: OrganizedRecipe = {
    title: cleanLine(r.title, 200),
    description: cleanLine(r.description, 1000),
    ingredients: cleanLines(r.ingredients, 300),
    steps: cleanLines(r.steps, 2000),
    notes: cleanLines(r.notes, 1000),
    servings: wholeNumberOrNull(r.servings, 100),
    prepMinutes: wholeNumberOrNull(r.prepMinutes, 24 * 60),
    cookMinutes: wholeNumberOrNull(r.cookMinutes, 24 * 60),
  };
  if (!recipe.ingredients.length && !recipe.steps.length) return null;
  return recipe;
}
