// Free recipe import from websites. Most recipe sites embed schema.org Recipe
// data as JSON-LD for search engines; we read that. Social posts usually don't,
// so we fall back to the page's description text and split it heuristically.

import { type Category, categoryLabel, cleanText, cuisineOf, storableInt } from "./constants";
import { MAX_AI_CHARS, type OrganizedRecipe, recipeTextForAi } from "./recipe-ai";
import { splitRecipeText } from "./recipe-text";

export interface RecipeDraft {
  title: string;
  description: string;
  imageUrl: string;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  ingredients: string[];
  instructions: string[];
  cuisine: string;
  category: Category | "";
  tags: string[];
}

export interface ExtractResult {
  draft: RecipeDraft;
  // "structured": schema.org recipe data; "description": guessed from the page text.
  method: "structured" | "description" | "none";
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", frac12: "½", frac14: "¼",
  frac34: "¾", deg: "°", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  hellip: "…", eacute: "é", egrave: "è", ntilde: "ñ", uuml: "ü", ouml: "ö", auml: "ä",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

function text(v: unknown): string {
  if (typeof v !== "string") return "";
  return decodeEntities(decodeEntities(v.replace(/<[^>]+>/g, " ")))
    .replace(/\s+/g, " ")
    .trim();
}

function list(v: unknown): unknown[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function isRecipeNode(n: unknown): n is Record<string, unknown> {
  if (!n || typeof n !== "object") return false;
  const t = (n as Record<string, unknown>)["@type"];
  return list(t).some((x) => typeof x === "string" && x.toLowerCase() === "recipe");
}

function findRecipe(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 6 || !node || typeof node !== "object") return null;
  if (isRecipeNode(node)) return node;
  const values = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
  for (const v of values) {
    const found = findRecipe(v, depth + 1);
    if (found) return found;
  }
  return null;
}

// ISO 8601 durations like "PT1H30M".
export function durationMinutes(v: unknown): number | null {
  if (typeof v !== "string") return null;
  const m = v.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i);
  if (!m) return null;
  const mins = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return mins || null;
}

function servingsFrom(v: unknown): number | null {
  for (const item of list(v)) {
    const m = String(item).match(/\d+/);
    if (m) return Number(m[0]);
  }
  return null;
}

function imageFrom(v: unknown): string {
  for (const item of list(v)) {
    if (typeof item === "string") return item;
    if (item && typeof item === "object" && "url" in item) return String((item as { url: unknown }).url);
  }
  return "";
}

function instructionsFrom(v: unknown): string[] {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (typeof node === "string") {
      // Some sites put all steps in one string separated by newlines.
      node.split(/\n+/).map(text).filter(Boolean).forEach((s) => out.push(s));
    } else if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === "object") {
      const o = node as Record<string, unknown>;
      if (o.itemListElement) {
        if (o.name) out.push(`## ${text(o.name)}`);
        walk(o.itemListElement);
      } else if (o.text) out.push(text(o.text));
      else if (o.name) out.push(text(o.name));
    }
  };
  walk(v);
  return out;
}

export function mapCategory(values: string[]): Category | "" {
  const s = values.join(" ").toLowerCase();
  if (/bread|bak|cake|cookie|muffin|pastr|pie|tart|scone|biscuit|loaf|brownie/.test(s)) return "baking";
  if (/dessert|sweet|pudding|ice cream/.test(s)) return "dessert";
  if (/breakfast|brunch/.test(s)) return "breakfast";
  if (/soup|salad|stew/.test(s)) return "soup-salad";
  if (/\b(rice|noodles?|pasta|spaghetti|risotto|potato(es)?)\b/.test(s)) return "carbs";
  if (/side/.test(s)) return "side";
  if (/drink|beverage|cocktail|smoothie/.test(s)) return "drink";
  if (/snack|appetizer|starter/.test(s)) return "snack";
  if (/sauce|condiment|dressing|dip/.test(s)) return "sauce";
  if (/main|dinner|lunch|entree|entrée/.test(s)) return "main";
  return "";
}

function emptyDraft(): RecipeDraft {
  return {
    title: "", description: "", imageUrl: "", servings: null, prepMinutes: null, cookMinutes: null,
    ingredients: [], instructions: [], cuisine: "", category: "", tags: [],
  };
}

function metaContent(html: string, prop: string): string {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`,
    "i",
  );
  const m = html.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? "").trim() : "";
}

// Some sites put raw line breaks inside JSON strings, which JSON.parse rejects.
// Retry once with the control characters inside strings escaped.
function parseJsonLd(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    let out = "";
    let inString = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (inString && c === "\\") {
        out += c + (raw[i + 1] ?? "");
        i++;
      } else if (inString && c < " ") {
        out += c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\t" ? "\\t" : " ";
      } else {
        if (c === '"') inString = !inString;
        out += c;
      }
    }
    return JSON.parse(out);
  }
}

export function extractRecipeFromHtml(html: string): ExtractResult {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const [, body] of scripts) {
    let json: unknown;
    try {
      json = parseJsonLd(body.trim().replace(/^<!\[CDATA\[|\]\]>$/g, ""));
    } catch {
      continue;
    }
    const r = findRecipe(json);
    if (!r) continue;

    const cuisines = list(r.recipeCuisine).map(text).filter(Boolean);
    const categories = list(r.recipeCategory).map(text).filter(Boolean);
    const keywords = (typeof r.keywords === "string" ? r.keywords.split(",") : list(r.keywords).map(String))
      .map((k) => text(k).toLowerCase())
      .filter((k) => k && k.length < 25);

    return {
      method: "structured",
      draft: {
        title: text(r.name),
        description: text(r.description),
        imageUrl: imageFrom(r.image),
        servings: servingsFrom(r.recipeYield),
        prepMinutes: durationMinutes(r.prepTime),
        cookMinutes: durationMinutes(r.cookTime) ?? durationMinutes(r.totalTime),
        ingredients: list(r.recipeIngredient).map(text).filter(Boolean),
        instructions: instructionsFrom(r.recipeInstructions),
        cuisine: cuisines[0] ?? "",
        category: mapCategory([...categories, text(r.name)]),
        tags: [...new Set(keywords)].slice(0, 6),
      },
    };
  }

  // No structured data: use Open Graph tags, and try to split the description
  // (for public social posts this is often the caption).
  const draft = emptyDraft();
  draft.title = metaContent(html, "og:title") || text(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  draft.imageUrl = metaContent(html, "og:image");
  const description = metaContent(html, "og:description") || metaContent(html, "description");
  if (description) {
    const split = splitRecipeText(description.replace(/\\n/g, "\n"));
    draft.ingredients = split.ingredients;
    draft.instructions = split.steps;
    draft.description = split.ingredients.length ? split.notes.join("\n") : description;
  }
  return { draft, method: draft.ingredients.length ? "description" : "none" };
}

// Imported pages can hold values Postgres refuses, such as huge numbers or NUL characters.
export function draftForStorage(draft: RecipeDraft): RecipeDraft {
  return {
    ...draft,
    title: cleanText(draft.title),
    description: cleanText(draft.description),
    imageUrl: cleanText(draft.imageUrl),
    cuisine: cleanText(draft.cuisine),
    servings: storableInt(draft.servings),
    prepMinutes: storableInt(draft.prepMinutes),
    cookMinutes: storableInt(draft.cookMinutes),
    ingredients: draft.ingredients.map(cleanText),
    instructions: draft.instructions.map(cleanText),
    tags: draft.tags.map(cleanText),
  };
}

// The page's readable text, without scripts, styles, menus or tags, for when it has no recipe data.
// Menus, footers and sidebars are dropped so the AI's character limit is spent on the recipe.
export function pageText(html: string): string {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template|nav|footer|aside)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/?(p|div|br|li|h[1-6]|tr|section|article|header)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();
}

// What "Fill in recipe" sends to the AI for a website: the recipe the site publishes when it
// has one, which is short and exact, or else the page's text.
export function websiteTextForAi(html: string, result: ExtractResult): string {
  if (result.method !== "structured") return pageText(html).slice(0, MAX_AI_CHARS);
  const d = result.draft;
  const details = [
    d.servings ? `Serves: ${d.servings}` : "",
    d.prepMinutes ? `Prep time: ${d.prepMinutes} minutes` : "",
    d.cookMinutes ? `Cook time: ${d.cookMinutes} minutes` : "",
    d.cuisine ? `Cuisine: ${d.cuisine}` : "",
    d.category ? `Type: ${categoryLabel(d.category)}` : "",
  ].filter(Boolean);
  const recipe = recipeTextForAi({
    title: d.title,
    description: d.description,
    ingredients: d.ingredients.join("\n"),
    instructions: d.instructions.join("\n"),
    notes: "",
  });
  return [recipe, details.join("\n")].filter(Boolean).join("\n\n").slice(0, MAX_AI_CHARS);
}

// The rules' reading of a website in the shape the AI returns, for filling the form when AI can't help.
export function draftAsOrganized(d: RecipeDraft): OrganizedRecipe {
  return {
    title: d.title,
    description: d.description,
    ingredients: d.ingredients,
    steps: d.instructions,
    notes: [],
    servings: d.servings,
    prepMinutes: d.prepMinutes,
    cookMinutes: d.cookMinutes,
    category: d.category,
    cuisine: cuisineOf(d.cuisine),
  };
}
