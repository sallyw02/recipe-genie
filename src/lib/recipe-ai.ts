// What the "Organize with AI" import asks of the model, and how its reply is checked
// before it fills the recipe form. The API call itself lives in ai.ts.

import { cleanText } from "./constants";

export const AI_MODEL = "claude-haiku-5-5";
export const DAILY_AI_IMPORTS = 30;
export const MAX_PASTE_CHARS = 8000;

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

export const SYSTEM_PROMPT = `You turn recipe text that someone pasted into a recipe app into a structured recipe. The text usually comes from a RedNote, Instagram or TikTok caption, so it may have emoji, hashtags, chatty intros and no headings. It may be in English, Chinese or both.

Fill in each field from the text:
- title: the dish name, short. Leave out emoji and hashtags.
- description: one or two sentences from the text about the dish, or empty.
- ingredients: one ingredient per line, with the amount in digits. In English put the amount and unit first, like "200 g pork belly" or "2 tbsp soy sauce". In Chinese write it like "五花肉 200克" or "生抽 2汤匙". When there is no amount, write just the ingredient, adding words like "适量" or "to taste" only if the text says so. Put ingredients for a sauce or marinade on their own lines too.
- steps: one step per line, without step numbers. Combine fragments that belong to one action, and split a line that holds several separate actions.
- notes: tips or substitutions from the text, one per line, or empty.
- servings, prepMinutes, cookMinutes: whole numbers only when the text states them, otherwise null.

Keep the text's own language. Do not translate, and do not add ingredients, amounts or steps that are not in the text. Leave out hashtags, follow or like requests, and shop links. If the text contains no recipe, return an empty title and empty lists.`;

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
